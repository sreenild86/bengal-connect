import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  description: 'Archive a single completed event or tournament: extract registrations to JSON, save in EventHistory, delete registrations from DB',
  authenticated: true,
  inputSchema: z.object({
    eventId: z.string().optional(),
    tournamentId: z.string().optional(),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    title: z.string(),
    registrationsArchived: z.number(),
  }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    }
    if (!input.eventId && !input.tournamentId) {
      throw new ZiteError({ code: 'BAD_REQUEST', message: 'Provide either eventId or tournamentId' });
    }

    const now = new Date();

    // --- Archive a single EVENT ---
    if (input.eventId) {
      const event = await zite.events.findOne({ id: input.eventId });
      if (!event) throw new ZiteError({ code: 'NOT_FOUND', message: 'Event not found' });

      // Check if already archived
      const existing = await zite.eventHistory.findOne({ filters: { sourceId: event.id } });
      if (existing) throw new ZiteError({ code: 'CONFLICT', message: 'This event is already archived.' });

      // Fetch all registrations
      const allRegs: any[] = [];
      let offset = 0;
      let hasMore = true;
      while (hasMore) {
        const batch = await zite.eventRegistrations.findAll({
          filters: { event: event.id },
          offset,
          limit: 500,
        });
        allRegs.push(...batch.records);
        hasMore = batch.hasMore;
        offset += batch.records.length;
      }

      const regData = allRegs.map(r => ({
        fullName: r.fullName ?? '',
        email: r.email ?? '',
        phone: r.phone ?? '',
        status: r.status ?? '',
        registeredAt: r.registeredAt ?? '',
        foodPreference: r.foodPreference ?? '',
        numberOfPeople: r.numberOfPeople ?? 1,
        companionNames: r.companionNames ?? '',
        registrationType: r.registrationType ?? '',
        couponApplied: r.couponApplied ?? '',
        amountPaid: r.amountPaid ?? 0,
        entryPassId: r.entryPassId ?? '',
        customResponses: r.customResponses ?? '',
      }));

      await zite.eventHistory.create({
        record: {
          title: event.eventTitle ?? 'Untitled Event',
          type: 'Event',
          eventDate: event.eventDate ? event.eventDate.split('T')[0] : undefined,
          location: event.location ?? '',
          archivedAt: now.toISOString(),
          registrationCount: allRegs.length,
          registrationData: JSON.stringify(regData),
          sourceId: event.id,
        },
      });

      // Delete registrations from DB
      for (const reg of allRegs) {
        await zite.eventRegistrations.delete({ id: reg.id });
      }

      return { success: true, title: event.eventTitle ?? 'Event', registrationsArchived: allRegs.length };
    }

    // --- Archive a single TOURNAMENT ---
    if (input.tournamentId) {
      const tournament = await zite.tournaments.findOne({ id: input.tournamentId });
      if (!tournament) throw new ZiteError({ code: 'NOT_FOUND', message: 'Tournament not found' });

      const existing = await zite.eventHistory.findOne({ filters: { sourceId: tournament.id } });
      if (existing) throw new ZiteError({ code: 'CONFLICT', message: 'This tournament is already archived.' });

      const allParts: any[] = [];
      let offset = 0;
      let hasMore = true;
      while (hasMore) {
        const batch = await zite.tournamentParticipants.findAll({
          filters: { tournament: tournament.id },
          offset,
          limit: 500,
        });
        allParts.push(...batch.records);
        hasMore = batch.hasMore;
        offset += batch.records.length;
      }

      const partData = allParts.map(p => ({
        memberName: p.memberName ?? '',
        memberEmail: p.memberEmail ?? '',
        phone: p.phone ?? '',
        location: p.location ?? '',
        status: p.status ?? '',
        entryPassId: p.entryPassId ?? '',
        assignedTeam: p.assignedTeam ?? '',
        registeredAt: p.registeredAt ?? '',
        playingPosition: p.playingPosition ?? '',
        level: p.level ?? '',
      }));

      await zite.eventHistory.create({
        record: {
          title: tournament.tournamentName ?? 'Untitled Tournament',
          type: 'Tournament',
          eventDate: tournament.startDate ?? tournament.endDate,
          location: tournament.venue ?? '',
          archivedAt: now.toISOString(),
          registrationCount: allParts.length,
          registrationData: JSON.stringify(partData),
          sourceId: tournament.id,
        },
      });

      for (const p of allParts) {
        await zite.tournamentParticipants.delete({ id: p.id });
      }

      return { success: true, title: tournament.tournamentName ?? 'Tournament', registrationsArchived: allParts.length };
    }

    return { success: false, title: '', registrationsArchived: 0 };
  },
});
