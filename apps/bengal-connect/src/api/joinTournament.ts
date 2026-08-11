import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({
    tournamentId: z.string(),
    paymentScreenshotUrl: z.string().optional(),
    playingPosition: z.string().optional(),
    level: z.string().optional(),
  }),
  outputSchema: z.object({ success: z.boolean(), entryPassId: z.string() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    const member = await zite.members.findOne({ filters: { email: context.user.email, status: 'Approved' } });
    if (!member) throw new ZiteError({ code: 'FORBIDDEN', message: 'Only approved members can register for tournaments.' });

    const tournament = await zite.tournaments.findOne({ id: input.tournamentId });
    if (!tournament) throw new ZiteError({ code: 'NOT_FOUND', message: 'Tournament not found.' });
    if (tournament.status !== 'Registration Open') throw new ZiteError({ code: 'BAD_REQUEST', message: 'Registration is not open for this tournament.' });

    // Check for existing registration — allow re-registration if previously rejected
    const { records: existingRecords } = await zite.tournamentParticipants.findAll({
      filters: { memberEmail: context.user.email, tournament: input.tournamentId },
      limit: 10,
    });
    const existing = existingRecords[0];
    if (existing) {
      if (existing.status === 'Rejected') {
        // Delete the rejected record so they can re-register fresh
        await zite.tournamentParticipants.delete({ id: existing.id });
      } else {
        throw new ZiteError({ code: 'CONFLICT', message: 'You have already registered for this tournament.' });
      }
    }

    // Check max participants (exclude rejected) — auto-close if full
    if (tournament.maxParticipants && tournament.maxParticipants > 0) {
      const { records: allP } = await zite.tournamentParticipants.findAll({
        filters: { tournament: input.tournamentId, status: { not: 'Rejected' } },
        limit: 2000,
        fields: ['id'],
      });
      if (allP.length >= tournament.maxParticipants) {
        // Auto-close registration
        await zite.tournaments.update({ id: input.tournamentId, record: { status: 'Registration Closed' } });
        throw new ZiteError({ code: 'BAD_REQUEST', message: 'This tournament has reached maximum participants. Registration is now closed.' });
      }
    }

    if (!input.paymentScreenshotUrl) {
      throw new ZiteError({ code: 'BAD_REQUEST', message: 'Payment screenshot is required for registration.' });
    }

    const entryPassId = `EP-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

    const record: Record<string, unknown> = {
      memberName: member.fullName ?? context.user.firstName ?? '',
      memberEmail: context.user.email,
      phone: member.phone ?? '',
      location: member.neighborhoodInBengaluru ?? member.hometown ?? '',
      tournament: input.tournamentId,
      status: 'Pending',
      entryPassId,
      playingPosition: input.playingPosition ?? '',
      level: input.level ?? '',
    };

    if (input.paymentScreenshotUrl) {
      record.paymentScreenshot = [{ url: input.paymentScreenshotUrl }];
    }

    await zite.tournamentParticipants.create({ record });

    // Check if this was the last slot (exclude rejected) — auto-close
    if (tournament.maxParticipants && tournament.maxParticipants > 0) {
      const { records: afterAll } = await zite.tournamentParticipants.findAll({
        filters: { tournament: input.tournamentId, status: { not: 'Rejected' } },
        limit: 2000,
        fields: ['id'],
      });
      if (afterAll.length >= tournament.maxParticipants) {
        await zite.tournaments.update({ id: input.tournamentId, record: { status: 'Registration Closed' } });
      }
    }

    return { success: true, entryPassId };
  },
});
