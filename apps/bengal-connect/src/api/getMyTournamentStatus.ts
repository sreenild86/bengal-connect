import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    participations: z.array(z.object({
      id: z.string(),
      tournamentId: z.string(),
      tournamentName: z.string(),
      sportName: z.string(),
      sportEmoji: z.string(),
      status: z.string(),
      entryPassId: z.string(),
      assignedTeam: z.string(),
      registeredAt: z.string(),
      playingPosition: z.string(),
      level: z.string(),
      phone: z.string(),
      memberName: z.string(),
    })),
  }),
  execute: async ({ context }) => {
    await enrichCurrentUser(context);
    const { records } = await zite.tournamentParticipants.findAll({
      filters: { memberEmail: context.user.email },
      limit: 200,
    });

    if (records.length === 0) return { participations: [] };

    const tournamentIds = [...new Set(records.map(r => {
      const tid = Array.isArray(r.tournament) ? r.tournament[0] : r.tournament;
      return tid;
    }).filter(Boolean))] as string[];

    const [{ records: tournaments }, { records: sports }] = await Promise.all([
      zite.tournaments.findAll({ limit: 500 }),
      zite.sports.findAll({ limit: 100 }),
    ]);

    const tournamentMap = new Map(tournaments.map(t => [t.id, t]));
    const sportMap = new Map(sports.map(s => [s.id, s]));

    return {
      participations: records.map(r => {
        const tid = Array.isArray(r.tournament) ? r.tournament[0] : r.tournament;
        const t = tid ? tournamentMap.get(tid) : undefined;
        const sportId = t ? (Array.isArray(t.sport) ? t.sport[0] : t.sport) : undefined;
        const sport = sportId ? sportMap.get(sportId) : undefined;
        return {
          id: r.id,
          tournamentId: tid ?? '',
          tournamentName: t?.tournamentName ?? '',
          sportName: sport?.sportName ?? '',
          sportEmoji: sport?.emoji ?? '🏅',
          status: r.status ?? 'Pending',
          entryPassId: r.entryPassId ?? '',
          assignedTeam: r.assignedTeam ?? '',
          registeredAt: r.registeredAt ?? '',
          playingPosition: (r as any).playingPosition ?? '',
          level: (r as any).level ?? '',
          phone: r.phone ?? '',
          memberName: r.memberName ?? '',
        };
      }),
    };
  },
});
