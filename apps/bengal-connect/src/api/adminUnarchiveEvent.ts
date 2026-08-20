import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  description: 'Un-archive a previously archived event or tournament: restore registrations from history back into the DB and delete the history record',
  authenticated: true,
  inputSchema: z.object({
    historyId: z.string(),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    title: z.string(),
    registrationsRestored: z.number(),
  }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    }

    const record = await zite.eventHistory.findOne({ id: input.historyId });
    if (!record) throw new ZiteError({ code: 'NOT_FOUND', message: 'History record not found' });

    let registrations: Record<string, any>[] = [];
    if (record.registrationData) {
      try { registrations = JSON.parse(record.registrationData); } catch { /* ignore */ }
    }

    const sourceId = record.sourceId ?? '';
    const type = record.type ?? 'Event';

    if (type === 'Event') {
      // Verify the source event still exists
      const event = sourceId ? await zite.events.findOne({ id: sourceId }) : null;
      if (!event) {
        throw new ZiteError({ code: 'NOT_FOUND', message: 'The original event no longer exists in the database. Cannot un-archive.' });
      }

      // Restore registrations in batches of 100
      let restored = 0;
      for (let i = 0; i < registrations.length; i += 100) {
        const batch = registrations.slice(i, i + 100);
        await zite.eventRegistrations.bulkCreate({
          records: batch.map(r => ({
            event: sourceId,
            fullName: r.fullName ?? '',
            email: r.email ?? '',
            phone: r.phone ?? '',
            status: r.status ?? 'Pending',
            registeredAt: r.registeredAt || null,
            foodPreference: r.foodPreference || null,
            numberOfPeople: r.numberOfPeople ?? 1,
            companionNames: r.companionNames ?? '',
            registrationType: r.registrationType ?? 'Member',
            couponApplied: r.couponApplied ?? '',
            amountPaid: r.amountPaid ?? null,
            entryPassId: r.entryPassId ?? '',
            customResponses: r.customResponses ?? '',
          })),
        });
        restored += batch.length;
      }

      // Delete the history record
      await zite.eventHistory.delete({ id: input.historyId });

      return { success: true, title: record.title ?? 'Event', registrationsRestored: restored };
    }

    if (type === 'Tournament') {
      const tournament = sourceId ? await zite.tournaments.findOne({ id: sourceId }) : null;
      if (!tournament) {
        throw new ZiteError({ code: 'NOT_FOUND', message: 'The original tournament no longer exists in the database. Cannot un-archive.' });
      }

      let restored = 0;
      for (let i = 0; i < registrations.length; i += 100) {
        const batch = registrations.slice(i, i + 100);
        await zite.tournamentParticipants.bulkCreate({
          records: batch.map(p => ({
            tournament: sourceId,
            memberName: p.memberName ?? '',
            memberEmail: p.memberEmail ?? '',
            phone: p.phone ?? '',
            location: p.location ?? '',
            status: p.status ?? 'Pending',
            entryPassId: p.entryPassId ?? '',
            assignedTeam: p.assignedTeam ?? '',
            registeredAt: p.registeredAt || null,
            playingPosition: p.playingPosition ?? '',
            level: p.level ?? '',
          })),
        });
        restored += batch.length;
      }

      await zite.eventHistory.delete({ id: input.historyId });

      return { success: true, title: record.title ?? 'Tournament', registrationsRestored: restored };
    }

    throw new ZiteError({ code: 'BAD_REQUEST', message: 'Unknown history type' });
  },
});
