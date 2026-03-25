import { z } from 'zod';
import { createEndpoint, Events, EventRegistrations, Tournaments, TournamentParticipants, EventHistory, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Archive past events and tournaments: extract registrations to JSON, save in EventHistory, delete registrations from DB',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    archivedEvents: z.number(),
    archivedTournaments: z.number(),
    totalRegistrationsArchived: z.number(),
  }),
  execute: async ({ context }) => {
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    }

    const now = new Date();
    let archivedEvents = 0;
    let archivedTournaments = 0;
    let totalRegs = 0;

    // --- Archive past EVENTS ---
    const { records: allEvents } = await Events.findAll({ limit: 500 });
    const pastEvents = allEvents.filter(e => {
      if (!e.eventDate) return false;
      return new Date(e.eventDate) < now;
    });

    for (const event of pastEvents) {
      // Check if already archived
      const existing = await EventHistory.findOne({ filters: { sourceId: event.id } });
      if (existing) continue;

      // Fetch all registrations for this event
      const allRegs: any[] = [];
      let offset = 0;
      let hasMore = true;
      while (hasMore) {
        const batch = await EventRegistrations.findAll({
          filters: { event: event.id },
          offset,
          limit: 500,
        });
        allRegs.push(...batch.records);
        hasMore = batch.hasMore;
        offset += batch.records.length;
      }

      if (allRegs.length === 0) continue;

      // Store registration data as JSON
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

      // Save to EventHistory
      await EventHistory.create({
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
        await EventRegistrations.delete({ id: reg.id });
      }

      archivedEvents++;
      totalRegs += allRegs.length;
    }

    // --- Archive past TOURNAMENTS ---
    const { records: allTournaments } = await Tournaments.findAll({ limit: 500 });
    const pastTournaments = allTournaments.filter(t => {
      if (t.endDate) return new Date(t.endDate) < now;
      if (t.startDate) return new Date(t.startDate) < now;
      return false;
    });

    for (const tournament of pastTournaments) {
      const existing = await EventHistory.findOne({ filters: { sourceId: tournament.id } });
      if (existing) continue;

      const allParts: any[] = [];
      let offset = 0;
      let hasMore = true;
      while (hasMore) {
        const batch = await TournamentParticipants.findAll({
          filters: { tournament: tournament.id },
          offset,
          limit: 500,
        });
        allParts.push(...batch.records);
        hasMore = batch.hasMore;
        offset += batch.records.length;
      }

      if (allParts.length === 0) continue;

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

      await EventHistory.create({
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
        await TournamentParticipants.delete({ id: p.id });
      }

      archivedTournaments++;
      totalRegs += allParts.length;
    }

    return { archivedEvents, archivedTournaments, totalRegistrationsArchived: totalRegs };
  },
});
