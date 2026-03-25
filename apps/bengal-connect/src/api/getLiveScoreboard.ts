import { z } from 'zod';
import { createEndpoint, Tournaments, TournamentFixtures, Sports } from 'zite-integrations-backend-sdk';

const matchSchema = z.object({
  id: z.string(),
  matchTitle: z.string(),
  teamA: z.string(),
  teamB: z.string(),
  scoreA: z.string(),
  scoreB: z.string(),
  status: z.string(),
  result: z.string(),
  venue: z.string(),
  matchDate: z.string(),
  matchNumber: z.number(),
});

export default createEndpoint({
  description: 'Get live/current matches from active tournaments for the homepage scoreboard',
  inputSchema: z.object({}),
  outputSchema: z.object({
    tournament: z.object({
      id: z.string(),
      name: z.string(),
      sportName: z.string(),
      sportEmoji: z.string(),
      venue: z.string(),
      status: z.string(),
    }).nullable(),
    liveMatches: z.array(matchSchema),
    upcomingMatches: z.array(matchSchema),
    recentMatches: z.array(matchSchema),
  }),
  execute: async () => {
    // Find active tournaments
    const { records: tournaments } = await Tournaments.findAll({
      filters: { status: { in: ['In Progress', 'Registration Closed', 'Registration Open'] } },
      limit: 10,
    });

    if (tournaments.length === 0) {
      return { tournament: null, liveMatches: [], upcomingMatches: [], recentMatches: [] };
    }

    // Fetch fixtures for ALL active tournaments to find the one with live matches
    const allFixtures = await Promise.all(
      tournaments.map(async (t) => {
        const { records } = await TournamentFixtures.findAll({
          filters: { tournament: t.id },
          limit: 100,
        });
        return { tournament: t, fixtures: records };
      })
    );

    // Prioritize: tournament with live fixtures > "In Progress" status > most fixtures > nearest start date
    const scored = allFixtures.map(({ tournament: t, fixtures }) => {
      const liveCount = fixtures.filter(f => f.status === 'Live').length;
      const hasFixtures = fixtures.length > 0 ? 1 : 0;
      const statusOrder: Record<string, number> = { 'In Progress': 3, 'Registration Closed': 2, 'Registration Open': 1 };
      return {
        tournament: t,
        fixtures,
        score: liveCount * 1000 + hasFixtures * 100 + (statusOrder[t.status ?? ''] ?? 0),
      };
    });

    scored.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      // Tie-break: nearest upcoming start date
      return (a.tournament.startDate ?? '').localeCompare(b.tournament.startDate ?? '');
    });

    const best = scored[0];
    const tournament = best.tournament;
    const fixtures = best.fixtures;

    // Get sport info
    const sportId = Array.isArray(tournament.sport) ? tournament.sport[0] : tournament.sport;
    let sportName = '';
    let sportEmoji = '🏆';
    if (sportId) {
      const sport = await Sports.findOne({ id: sportId });
      if (sport) {
        sportName = sport.sportName ?? '';
        sportEmoji = sport.emoji ?? '🏆';
      }
    }

    const mapMatch = (f: typeof fixtures[0]) => ({
      id: f.id,
      matchTitle: f.matchTitle ?? '',
      teamA: f.teamA ?? 'TBD',
      teamB: f.teamB ?? 'TBD',
      scoreA: f.scoreA ?? '-',
      scoreB: f.scoreB ?? '-',
      status: f.status ?? 'Upcoming',
      result: f.result ?? '',
      venue: f.venue ?? tournament.venue ?? '',
      matchDate: f.matchDate ?? '',
      matchNumber: f.matchNumber ?? 0,
    });

    const live = fixtures.filter(f => f.status === 'Live').map(mapMatch);
    const upcoming = fixtures
      .filter(f => f.status === 'Upcoming')
      .sort((a, b) => (a.matchDate ?? '').localeCompare(b.matchDate ?? ''))
      .slice(0, 3)
      .map(mapMatch);
    const recent = fixtures
      .filter(f => f.status === 'Completed')
      .sort((a, b) => (b.matchDate ?? '').localeCompare(a.matchDate ?? ''))
      .slice(0, 3)
      .map(mapMatch);

    return {
      tournament: {
        id: tournament.id,
        name: tournament.tournamentName ?? '',
        sportName,
        sportEmoji,
        venue: tournament.venue ?? '',
        status: tournament.status ?? '',
      },
      liveMatches: live,
      upcomingMatches: upcoming,
      recentMatches: recent,
    };
  },
});
