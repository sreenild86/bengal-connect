import { z } from 'zod';
import { createEndpoint, TournamentFixtures, Members, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({
    id: z.string().optional(),
    tournamentId: z.string(),
    matchTitle: z.string(),
    teamA: z.string(),
    teamB: z.string(),
    matchDate: z.string().optional(),
    venue: z.string().optional(),
    scoreA: z.string().optional(),
    scoreB: z.string().optional(),
    status: z.string().optional(),
    result: z.string().optional(),
    matchNumber: z.number().optional(),
  }),
  outputSchema: z.object({ success: z.boolean(), id: z.string() }),
  execute: async ({ input, context }) => {
    const isAdmin = context.user.role === 'Admin' || context.user.role === 'Super Admin';
    const member = await Members.findOne({ filters: { email: context.user.email } });
    const customRoles = member?.customRole ? member.customRole.split(',').map(s => s.trim()).filter(Boolean) : [];
    const isOrganiser = customRoles.some(r => r.toLowerCase().includes('organiser') || r.toLowerCase().includes('organizer') || r.toUpperCase().includes('TO'));
    if (!isAdmin && !isOrganiser) throw new ZiteError({ code: 'FORBIDDEN', message: 'Access denied.' });

    const record: Record<string, unknown> = {
      matchTitle: input.matchTitle,
      tournament: input.tournamentId,
      teamA: input.teamA,
      teamB: input.teamB,
      matchDate: input.matchDate || undefined,
      venue: input.venue ?? '',
      scoreA: input.scoreA ?? '',
      scoreB: input.scoreB ?? '',
      status: input.status ?? 'Upcoming',
      result: input.result ?? '',
      matchNumber: input.matchNumber ?? 0,
    };

    if (input.id) {
      await TournamentFixtures.update({ id: input.id, record });
      return { success: true, id: input.id };
    }
    const r = await TournamentFixtures.create({ record });
    return { success: true, id: r.id };
  },
});
