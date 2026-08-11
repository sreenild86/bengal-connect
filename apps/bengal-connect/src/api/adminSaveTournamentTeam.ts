import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({
    id: z.string().optional(),
    tournamentId: z.string(),
    teamName: z.string(),
    playerNames: z.string().optional(),
    captain: z.string().optional(),
    wins: z.number().optional(),
    draws: z.number().optional(),
    losses: z.number().optional(),
    points: z.number().optional(),
    goalsFor: z.number().optional(),
    goalsAgainst: z.number().optional(),
    group: z.string().optional(),
  }),
  outputSchema: z.object({ success: z.boolean(), id: z.string() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    const isAdmin = context.user.role === 'Admin' || context.user.role === 'Super Admin';
    const member = await zite.members.findOne({ filters: { email: context.user.email } });
    const customRoles = member?.customRole ? member.customRole.split(',').map(s => s.trim()).filter(Boolean) : [];
    const isOrganiser = customRoles.some(r => r.toLowerCase().includes('organiser') || r.toLowerCase().includes('organizer') || r.toUpperCase().includes('TO'));
    if (!isAdmin && !isOrganiser) throw new ZiteError({ code: 'FORBIDDEN', message: 'Access denied.' });

    const record: Record<string, unknown> = {
      teamName: input.teamName,
      tournament: input.tournamentId,
      playerNames: input.playerNames ?? '',
      captain: input.captain ?? '',
      wins: input.wins ?? 0,
      draws: input.draws ?? 0,
      losses: input.losses ?? 0,
      points: (input.wins ?? 0) * 3 + (input.draws ?? 0) * 1,
      goalsFor: input.goalsFor ?? 0,
      goalsAgainst: input.goalsAgainst ?? 0,
      group: input.group ?? '',
    };

    let teamId: string;
    if (input.id) {
      await zite.tournamentTeams.update({ id: input.id, record });
      teamId = input.id;
    } else {
      const r = await zite.tournamentTeams.create({ record });
      teamId = r.id;
    }

    // Auto-assign team name to matching participants
    if (input.playerNames) {
      const playerList = input.playerNames.split(',').map(n => n.trim().toLowerCase()).filter(Boolean);
      if (playerList.length > 0) {
        const { records: participants } = await zite.tournamentParticipants.findAll({
          filters: { tournament: input.tournamentId, status: 'Approved' },
          limit: 500,
        });
        for (const p of participants) {
          const pName = (p.memberName ?? '').trim().toLowerCase();
          if (pName && playerList.includes(pName)) {
            await zite.tournamentParticipants.update({ id: p.id, record: { assignedTeam: input.teamName } });
          }
        }
      }
    }

    return { success: true, id: teamId };
  },
});
