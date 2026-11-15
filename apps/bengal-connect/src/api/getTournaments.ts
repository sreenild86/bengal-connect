import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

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
  maxTeams: z.number(),
  individualFee: z.number(),
  teamFee: z.number(),
  openToPublic: z.boolean(),
  openToPublicTeams: z.boolean(),
  teamOwnerFormId: z.string(),
  ownerFormPublic: z.boolean(),
  publicIndividualFee: z.number(),
  publicTeamFee: z.number(),
  individualCount: z.number(),
  teamRegCount: z.number(),
  organiserName: z.string(),
  venue: z.string(),
  startDate: z.string(),
  endDate: z.string(),
  teamCount: z.number(),
  fixtureCount: z.number(),
  participantCount: z.number(),
  ownerSpotsTotal: z.number(),
  ownerSpotsFilled: z.number(),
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
      zite.tournaments.findAll({ filters, limit: 500 }),
      zite.sports.findAll({ limit: 100, fields: ['sportName', 'emoji'] }),
      // Only fetch the tournament link field for counting — not full records
      zite.tournamentTeams.findAll({ limit: 2000, fields: ['tournament'] }),
      zite.tournamentFixtures.findAll({ limit: 2000, fields: ['tournament'] }),
      zite.tournamentParticipants.findAll({ limit: 2000, fields: ['tournament', 'registrationType', 'status'] }),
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
    const indivCounts = new Map<string, number>();
    const teamRegCounts = new Map<string, number>();
    for (const p of participants) {
      const tid = Array.isArray(p.tournament) ? p.tournament[0] : p.tournament;
      if (!tid) continue;
      if (p.registrationType !== 'Team') participantCounts.set(tid, (participantCounts.get(tid) ?? 0) + 1);
      if (p.status === 'Rejected') continue;
      const m = p.registrationType === 'Team' ? teamRegCounts : indivCounts;
      m.set(tid, (m.get(tid) ?? 0) + 1);
    }

    // Team owner spot counts (form max submissions, else max teams)
    const ownerFormIds = [...new Set(records.map(r => r.teamOwnerFormId).filter(Boolean) as string[])];
    const ownerForms = new Map<string, number>();
    const ownerPublic = new Set<string>();
    const ownerSubs: { formId: string; tournamentId: string }[] = [];
    await Promise.all(ownerFormIds.map(async fid => {
      const [f, s] = await Promise.all([
        zite.forms.findOne({ id: fid }),
        zite.formSubmissions.findAll({ filters: { formId: fid }, limit: 2000, fields: ['tournamentId'] }),
      ]);
      ownerForms.set(fid, f?.maxSubmissions ?? 0);
      if (f?.visibility === 'Public') ownerPublic.add(fid);
      s.records.forEach(x => ownerSubs.push({ formId: fid, tournamentId: x.tournamentId ?? '' }));
    }));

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
          maxTeams: r.maxTeams ?? 0,
          individualFee: r.individualFee ?? 0,
          teamFee: r.teamFee ?? 0,
          openToPublic: !!r.openToPublic,
          openToPublicTeams: !!r.openToPublicTeams,
          teamOwnerFormId: r.teamOwnerFormId ?? '',
          ownerFormPublic: !!r.teamOwnerFormId && ownerPublic.has(r.teamOwnerFormId),
          publicIndividualFee: r.publicIndividualFee ?? 0,
          publicTeamFee: r.publicTeamFee ?? 0,
          individualCount: indivCounts.get(r.id) ?? 0,
          teamRegCount: teamRegCounts.get(r.id) ?? 0,
          organiserName: r.organiserName ?? '',
          venue: r.venue ?? '',
          startDate: r.startDate ?? '',
          endDate: r.endDate ?? '',
          teamCount: teamCounts.get(r.id) ?? 0,
          fixtureCount: fixtureCounts.get(r.id) ?? 0,
          participantCount: participantCounts.get(r.id) ?? 0,
          ownerSpotsTotal: r.teamOwnerFormId ? (ownerForms.get(r.teamOwnerFormId) || r.maxTeams || 0) : 0,
          ownerSpotsFilled: r.teamOwnerFormId ? ownerSubs.filter(x => x.formId === r.teamOwnerFormId && (!x.tournamentId || x.tournamentId === r.id)).length : 0,
        };
      }),
    };
  },
});
