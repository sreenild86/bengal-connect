import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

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
    await enrichCurrentUser(context);
    const isAdmin = context.user.role === 'Admin' || context.user.role === 'Super Admin';
    const member = await zite.members.findOne({ filters: { email: context.user.email } });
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

    let fixtureId: string;
    if (input.id) {
      await zite.tournamentFixtures.update({ id: input.id, record });
      fixtureId = input.id;
    } else {
      const r = await zite.tournamentFixtures.create({ record });
      fixtureId = r.id;
    }

    // Auto-recalculate team stats from all completed/live fixtures
    await recalcTeamStats(input.tournamentId);

    return { success: true, id: fixtureId };
  },
});

/** Recalculate W/D/L, GF/GA, Points for all teams from completed fixtures */
async function recalcTeamStats(tournamentId: string) {
  const [{ records: fixtures }, { records: teams }] = await Promise.all([
    zite.tournamentFixtures.findAll({ filters: { tournament: tournamentId }, limit: 500 }),
    zite.tournamentTeams.findAll({ filters: { tournament: tournamentId }, limit: 500 }),
  ]);

  // Only count completed fixtures for stats
  const completed = fixtures.filter(f => f.status === 'Completed');

  // Build stats map keyed by team name
  const stats = new Map<string, { wins: number; draws: number; losses: number; goalsFor: number; goalsAgainst: number }>();
  for (const t of teams) {
    stats.set(t.teamName ?? '', { wins: 0, draws: 0, losses: 0, goalsFor: 0, goalsAgainst: 0 });
  }

  for (const f of completed) {
    const a = f.teamA ?? '';
    const b = f.teamB ?? '';
    const sA = parseInt(f.scoreA ?? '0', 10) || 0;
    const sB = parseInt(f.scoreB ?? '0', 10) || 0;

    const statsA = stats.get(a);
    const statsB = stats.get(b);

    if (statsA) {
      statsA.goalsFor += sA;
      statsA.goalsAgainst += sB;
      if (sA > sB) statsA.wins++;
      else if (sA < sB) statsA.losses++;
      else statsA.draws++;
    }
    if (statsB) {
      statsB.goalsFor += sB;
      statsB.goalsAgainst += sA;
      if (sB > sA) statsB.wins++;
      else if (sB < sA) statsB.losses++;
      else statsB.draws++;
    }
  }

  // Update each team record
  const updates = teams.map(t => {
    const s = stats.get(t.teamName ?? '');
    if (!s) return null;
    return zite.tournamentTeams.update({
      id: t.id,
      record: {
        wins: s.wins,
        draws: s.draws,
        losses: s.losses,
        goalsFor: s.goalsFor,
        goalsAgainst: s.goalsAgainst,
        points: s.wins * 3 + s.draws,
      },
    });
  }).filter(Boolean);

  await Promise.all(updates);
}
