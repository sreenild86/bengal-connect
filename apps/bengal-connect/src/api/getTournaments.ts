import { z } from 'zod';
import { createEndpoint, Tournaments, Sports, TournamentTeams, TournamentFixtures, TournamentParticipants } from 'zite-integrations-backend-sdk';

const tournamentSchema = z.object({
  id: z.string(),
  tournamentName: z.string(),
  sportId: z.string(),
  sportName: z.string(),
  sportEmoji: z.string(),
  year: z.number(),
  month: z.string(),
  status: z.string(),
  description: z.string(),
  maxParticipants: z.number(),
  organiserName: z.string(),
  venue: z.string(),
  startDate: z.string(),
  endDate: z.string(),
  teamCount: z.number(),
  fixtureCount: z.number(),
  participantCount: z.number(),
});

export default createEndpoint({
  inputSchema: z.object({
    sportId: z.string().optional(),
    year: z.number().optional(),
    month: z.string().optional(),
    includeAll: z.boolean().optional(),
  }),
  outputSchema: z.object({ tournaments: z.array(tournamentSchema) }),
  execute: async ({ input }) => {
    const filters: Record<string, unknown> = {};
    if (input.sportId) filters.sport = input.sportId;
    if (input.year) filters.year = input.year;
    if (input.month) filters.month = input.month;
    if (!input.includeAll) filters.status = { not: 'Draft' };

    const [{ records }, { records: sports }, { records: teams }, { records: fixtures }, { records: participants }] = await Promise.all([
      Tournaments.findAll({ filters, limit: 500 }),
      Sports.findAll({ limit: 100, fields: ['sportName', 'emoji'] }),
      // Only fetch the tournament link field for counting — not full records
      TournamentTeams.findAll({ limit: 2000, fields: ['tournament'] }),
      TournamentFixtures.findAll({ limit: 2000, fields: ['tournament'] }),
      TournamentParticipants.findAll({ limit: 2000, fields: ['tournament'] }),
    ]);

    const sportMap = new Map(sports.map(s => [s.id, s]));
    const teamCounts = new Map<string, number>();
    const fixtureCounts = new Map<string, number>();
    const participantCounts = new Map<string, number>();

    for (const t of teams) {
      const tid = Array.isArray(t.tournament) ? t.tournament[0] : t.tournament;
      if (tid) teamCounts.set(tid, (teamCounts.get(tid) ?? 0) + 1);
    }
    for (const f of fixtures) {
      const tid = Array.isArray(f.tournament) ? f.tournament[0] : f.tournament;
      if (tid) fixtureCounts.set(tid, (fixtureCounts.get(tid) ?? 0) + 1);
    }
    for (const p of participants) {
      const tid = Array.isArray(p.tournament) ? p.tournament[0] : p.tournament;
      if (tid) participantCounts.set(tid, (participantCounts.get(tid) ?? 0) + 1);
    }

    return {
      tournaments: records.map(r => {
        const sportId = Array.isArray(r.sport) ? r.sport[0] : r.sport;
        const sport = sportId ? sportMap.get(sportId) : undefined;
        return {
          id: r.id,
          tournamentName: r.tournamentName ?? '',
          sportId: sportId ?? '',
          sportName: sport?.sportName ?? '',
          sportEmoji: sport?.emoji ?? '🏅',
          year: r.year ?? new Date().getFullYear(),
          month: r.month ?? '',
          status: r.status ?? 'Draft',
          description: r.description ?? '',
          maxParticipants: r.maxParticipants ?? 0,
          organiserName: r.organiserName ?? '',
          venue: r.venue ?? '',
          startDate: r.startDate ?? '',
          endDate: r.endDate ?? '',
          teamCount: teamCounts.get(r.id) ?? 0,
          fixtureCount: fixtureCounts.get(r.id) ?? 0,
          participantCount: participantCounts.get(r.id) ?? 0,
        };
      }),
    };
  },
});
