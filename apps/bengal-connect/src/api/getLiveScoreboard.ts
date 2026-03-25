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
    // Find active tournaments (In Progress first, then Registration Closed/Open)
    const { records: tournaments } = await Tournaments.findAll({
      filters: { status: { in: ['In Progress', 'Registration Closed', 'Registration Open'] } },
      limit: 10,
    });

    if (tournaments.length === 0) {
      return { tournament: null, liveMatches: [], upcomingMatches: [], recentMatches: [] };
    }

    // Prefer "In Progress", then most recent by startDate
    const sorted = tournaments.sort((a, b) => {
      const order: Record<string, number> = { 'In Progress': 0, 'Registration Closed': 1, 'Registration Open': 2 };
      const diff = (order[a.status ?? ''] ?? 9) - (order[b.status ?? ''] ?? 9);
      if (diff !== 0) return diff;
      return (b.startDate ?? '').localeCompare(a.startDate ?? '');
    });

    const tournament = sorted[0];
    const tournamentId = tournament.id;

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

    // Fetch all fixtures for this tournament
    const { records: fixtures } = await TournamentFixtures.findAll({
      filters: { tournament: tournamentId },
      limit: 100,
    });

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
        id: tournamentId,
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
