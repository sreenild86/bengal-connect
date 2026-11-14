import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { checkCapacity, newEntryPassId, teamPlayerSchema } from '../lib/tournamentReg';

export default createEndpoint({
  description: 'Registers an approved member for a tournament as an individual or a team',
  authenticated: true,
  inputSchema: z.object({
    tournamentId: z.string(),
    paymentScreenshotUrl: z.string().optional(),
    registrationType: z.enum(['Individual', 'Team']).optional(),
    playingPosition: z.string().optional(),
    level: z.string().optional(),
    customResponses: z.record(z.string()).optional(),
    teamName: z.string().max(100).optional(),
    players: z.array(teamPlayerSchema).max(40).optional(),
  }),
  outputSchema: z.object({ success: z.boolean(), entryPassId: z.string() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    const member = await zite.members.findOne({ filters: { email: context.user.email, status: 'Approved' } });
    if (!member) throw new ZiteError({ code: 'FORBIDDEN', message: 'Only approved members can register for tournaments.' });

    const tournament = await zite.tournaments.findOne({ id: input.tournamentId });
    if (!tournament) throw new ZiteError({ code: 'NOT_FOUND', message: 'Tournament not found.' });
    if (tournament.status !== 'Registration Open') throw new ZiteError({ code: 'BAD_REQUEST', message: 'Registration is not open for this tournament.' });

    const type = input.registrationType ?? 'Individual';
    if (type === 'Team') {
      if (!input.teamName?.trim()) throw new ZiteError({ code: 'BAD_REQUEST', message: 'Team name is required.' });
      if (!input.players?.length) throw new ZiteError({ code: 'BAD_REQUEST', message: 'Add at least one player.' });
    }

    const { records: existingRecords } = await zite.tournamentParticipants.findAll({
      filters: { memberEmail: context.user.email, tournament: input.tournamentId },
      limit: 10,
    });
    const existing = existingRecords[0];
    if (existing) {
      if (existing.status === 'Rejected') await zite.tournamentParticipants.delete({ id: existing.id });
      else throw new ZiteError({ code: 'CONFLICT', message: 'You have already registered for this tournament.' });
    }

    await checkCapacity(tournament, type);

    if (!input.paymentScreenshotUrl) {
      throw new ZiteError({ code: 'BAD_REQUEST', message: 'Payment screenshot is required for registration.' });
    }

    const entryPassId = newEntryPassId();
    await zite.tournamentParticipants.create({
      record: {
        memberName: member.fullName ?? context.user.firstName ?? '',
        memberEmail: context.user.email,
        phone: member.phone ?? '',
        location: member.neighborhoodInBengaluru ?? member.hometown ?? '',
        tournament: input.tournamentId,
        status: 'Pending',
        entryPassId,
        registrationType: type,
        playingPosition: input.playingPosition ?? '',
        level: input.level ?? '',
        captainNomination: input.customResponses?.captainNomination || null,
        customResponses: input.customResponses ? JSON.stringify(input.customResponses) : '',
        teamName: type === 'Team' ? input.teamName!.trim() : '',
        teamPlayers: type === 'Team' ? JSON.stringify(input.players) : '',
        isGuest: false,
        paymentScreenshot: [{ url: input.paymentScreenshotUrl }],
      },
    });

    return { success: true, entryPassId };
  },
});
