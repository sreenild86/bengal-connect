import { z } from 'zod';
import { createEndpoint, TournamentParticipants, Tournaments, Members, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({ tournamentId: z.string() }),
  outputSchema: z.object({ success: z.boolean(), entryPassId: z.string() }),
  execute: async ({ input, context }) => {
    // Verify member is approved
    const member = await Members.findOne({ filters: { email: context.user.email, status: 'Approved' } });
    if (!member) throw new ZiteError({ code: 'FORBIDDEN', message: 'Only approved members can register for tournaments.' });

    // Verify tournament accepts registrations
    const tournament = await Tournaments.findOne({ id: input.tournamentId });
    if (!tournament) throw new ZiteError({ code: 'NOT_FOUND', message: 'Tournament not found.' });
    if (tournament.status !== 'Registration Open') throw new ZiteError({ code: 'BAD_REQUEST', message: 'Registration is not open for this tournament.' });

    // Check if already registered
    const existing = await TournamentParticipants.findOne({
      filters: { memberEmail: context.user.email, tournament: input.tournamentId },
    });
    if (existing) throw new ZiteError({ code: 'CONFLICT', message: 'You have already registered for this tournament.' });

    // Check max participants
    if (tournament.maxParticipants && tournament.maxParticipants > 0) {
      const { records } = await TournamentParticipants.findAll({
        filters: { tournament: input.tournamentId },
        limit: 1,
      });
      // Rough check
      const { records: allP } = await TournamentParticipants.findAll({
        filters: { tournament: input.tournamentId },
        limit: 2000,
        fields: ['id'],
      });
      if (allP.length >= tournament.maxParticipants) {
        throw new ZiteError({ code: 'BAD_REQUEST', message: 'This tournament has reached maximum participants.' });
      }
    }

    const entryPassId = `EP-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

    await TournamentParticipants.create({
      record: {
        memberName: member.fullName ?? context.user.firstName ?? '',
        memberEmail: context.user.email,
        phone: member.phone ?? '',
        location: member.neighborhoodInBengaluru ?? member.hometown ?? '',
        tournament: input.tournamentId,
        status: 'Pending',
        entryPassId,
      },
    });

    return { success: true, entryPassId };
  },
});
