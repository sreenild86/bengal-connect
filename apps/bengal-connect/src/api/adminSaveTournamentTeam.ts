import { z } from 'zod';
import { createEndpoint, TournamentTeams, Members, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({
    id: z.string().optional(),
    tournamentId: z.string(),
    teamName: z.string(),
    playerNames: z.string().optional(),
    captain: z.string().optional(),
    wins: z.number().optional(),
    losses: z.number().optional(),
    points: z.number().optional(),
  }),
  outputSchema: z.object({ success: z.boolean(), id: z.string() }),
  execute: async ({ input, context }) => {
    const isAdmin = context.user.role === 'Admin' || context.user.role === 'Super Admin';
    const member = await Members.findOne({ filters: { email: context.user.email } });
    const customRoles = member?.customRole ? member.customRole.split(',').map(s => s.trim()).filter(Boolean) : [];
    const isOrganiser = customRoles.some(r => r.toLowerCase().includes('organiser') || r.toLowerCase().includes('organizer') || r.toUpperCase().includes('TO'));
    if (!isAdmin && !isOrganiser) throw new ZiteError({ code: 'FORBIDDEN', message: 'Access denied.' });

    const record: Record<string, unknown> = {
      teamName: input.teamName,
      tournament: input.tournamentId,
      playerNames: input.playerNames ?? '',
      captain: input.captain ?? '',
      wins: input.wins ?? 0,
      losses: input.losses ?? 0,
      points: input.points ?? 0,
    };

    if (input.id) {
      await TournamentTeams.update({ id: input.id, record });
      return { success: true, id: input.id };
    }
    const r = await TournamentTeams.create({ record });
    return { success: true, id: r.id };
  },
});
