import { z } from 'zod';
import { createEndpoint, Tournaments, Sports, TournamentTeams, TournamentFixtures, TournamentParticipants } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  inputSchema: z.object({ tournamentId: z.string() }),
  outputSchema: z.object({
    tournament: z.object({
      id: z.string(), tournamentName: z.string(), sportName: z.string(), sportEmoji: z.string(),
      year: z.number(), month: z.string(), status: z.string(), description: z.string(),
      maxParticipants: z.number(), organiserName: z.string(), venue: z.string(),
      startDate: z.string(), endDate: z.string(),
    }),
    teams: z.array(z.object({
      id: z.string(), teamName: z.string(), playerNames: z.string(), captain: z.string(),
      wins: z.number(), draws: z.number(), losses: z.number(), points: z.number(),
      goalsFor: z.number(), goalsAgainst: z.number(), group: z.string(),
    })),
    fixtures: z.array(z.object({
      id: z.string(), matchTitle: z.string(), teamA: z.string(), teamB: z.string(),
      matchDate: z.string(), venue: z.string(), scoreA: z.string(), scoreB: z.string(),
      status: z.string(), result: z.string(), matchNumber: z.number(),
    })),
    approvedParticipants: z.array(z.object({
      id: z.string(), memberName: z.string(), assignedTeam: z.string(),
    })),
    rules: z.string(),
  }),
  execute: async ({ input }) => {
    const t = await Tournaments.findOne({ id: input.tournamentId });
    if (!t) throw new Error('Tournament not found');

    const sportId = Array.isArray(t.sport) ? t.sport[0] : t.sport;
    const sport = sportId ? await Sports.findOne({ id: sportId }) : undefined;

    const [{ records: teams }, { records: fixtures }, { records: participants }] = await Promise.all([
      TournamentTeams.findAll({ filters: { tournament: input.tournamentId }, limit: 500 }),
      TournamentFixtures.findAll({ filters: { tournament: input.tournamentId }, limit: 500 }),
      TournamentParticipants.findAll({ filters: { tournament: input.tournamentId, status: 'Approved' }, limit: 2000 }),
    ]);

    return {
      tournament: {
        id: t.id, tournamentName: t.tournamentName ?? '', sportName: sport?.sportName ?? '',
        sportEmoji: sport?.emoji ?? '🏅', year: t.year ?? 0, month: t.month ?? '',
        status: t.status ?? 'Draft', description: t.description ?? '',
        maxParticipants: t.maxParticipants ?? 0, organiserName: t.organiserName ?? '',
        venue: t.venue ?? '', startDate: t.startDate ?? '', endDate: t.endDate ?? '',
      },
      teams: teams.map(tm => ({
        id: tm.id, teamName: tm.teamName ?? '', playerNames: tm.playerNames ?? '',
        captain: tm.captain ?? '', wins: tm.wins ?? 0, draws: tm.draws ?? 0, losses: tm.losses ?? 0,
        points: (tm.wins ?? 0) * 3 + (tm.draws ?? 0) * 1,
        goalsFor: tm.goalsFor ?? 0, goalsAgainst: tm.goalsAgainst ?? 0, group: tm.group ?? '',
      })).sort((a, b) => b.points - a.points),
      fixtures: fixtures.map(f => ({
        id: f.id, matchTitle: f.matchTitle ?? '', teamA: f.teamA ?? '', teamB: f.teamB ?? '',
        matchDate: f.matchDate ?? '', venue: f.venue ?? '', scoreA: f.scoreA ?? '', scoreB: f.scoreB ?? '',
        status: f.status ?? 'Upcoming', result: f.result ?? '', matchNumber: f.matchNumber ?? 0,
      })).sort((a, b) => a.matchNumber - b.matchNumber),
      approvedParticipants: participants.map(p => ({
        id: p.id, memberName: p.memberName ?? '', assignedTeam: p.assignedTeam ?? '',
      })),
      rules: sport?.rulesStatus === 'Approved' ? (sport.rules ?? '') : '',
    };
  },
});
