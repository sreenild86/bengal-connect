import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

const last10 = (s?: string | null) => (s ?? '').replace(/\D/g, '').slice(-10);
const mask = (n?: string) => (n ?? '').split(' ').filter(Boolean).map(w => w[0] + '•'.repeat(Math.max(1, w.length - 1))).join(' ');
const norm = (s?: string | null) => (s ?? '').trim().toLowerCase();

const teamSchema = z.object({
  teamName: z.string(), captain: z.string(), group: z.string(),
  players: z.array(z.string()), wins: z.number(), losses: z.number(), points: z.number(),
});

export default createEndpoint({
  description: 'Lets a guest look up the status of their tournament and team owner registrations by phone number',
  inputSchema: z.object({ phone: z.string().min(1).max(20) }),
  outputSchema: z.object({
    results: z.array(z.object({
      kind: z.enum(['Player', 'Team', 'Team Owner']),
      tournamentName: z.string(),
      name: z.string(),
      teamName: z.string(),
      status: z.string(),
      registeredAt: z.string(),
      team: teamSchema.nullable(),
    })),
  }),
  execute: async ({ input }) => {
    const phone = last10(input.phone);
    if (phone.length < 10) throw new ZiteError({ code: 'BAD_REQUEST', message: 'Enter a valid 10-digit phone number.', userFacingMessage: 'Enter a valid 10-digit phone number.' });

    const [{ records: tournaments }, { records: parts }] = await Promise.all([
      zite.tournaments.findAll({ limit: 500, fields: ['tournamentName', 'teamOwnerFormId'] }),
      zite.tournamentParticipants.findAll({ filters: { isGuest: true }, limit: 2000, fields: ['memberName', 'phone', 'tournament', 'status', 'registrationType', 'teamName', 'assignedTeam', 'registeredAt'] }),
    ]);
    const tName = new Map(tournaments.map(t => [t.id, t.tournamentName ?? 'Tournament']));
    const first = (v?: string | string[]) => (Array.isArray(v) ? v[0] : v) ?? '';

    type Row = { kind: 'Player' | 'Team' | 'Team Owner'; tid: string; tournamentName: string; name: string; teamName: string; status: string; registeredAt: string };
    const rows: Row[] = parts
      .filter(p => last10(p.phone) === phone)
      .map(p => {
        const tid = first(p.tournament);
        return {
          kind: p.registrationType === 'Individual' ? 'Player' as const : 'Team' as const,
          tid,
          tournamentName: tName.get(tid) ?? 'Tournament',
          name: mask(p.memberName),
          teamName: p.assignedTeam || p.teamName || '',
          status: p.status ?? 'Pending',
          registeredAt: p.registeredAt ?? '',
        };
      });

    const formIds = [...new Set(tournaments.map(t => t.teamOwnerFormId).filter(Boolean) as string[])];
    const subs = await Promise.all(formIds.map(id => zite.formSubmissions.findAll({ filters: { formId: id }, limit: 2000, fields: ['responses', 'status', 'tournamentId', 'ownedTeam', 'submittedAt'] })));
    for (const s of subs.flatMap(r => r.records)) {
      let resp: Record<string, string> = {};
      try { resp = JSON.parse(s.responses || '{}'); } catch { /* ignore */ }
      if (last10(resp.phone) !== phone) continue;
      const tid = s.tournamentId ?? '';
      rows.push({
        kind: 'Team Owner', tid,
        tournamentName: tName.get(tid) ?? 'Tournament',
        name: mask(resp.fullName),
        teamName: s.ownedTeam ?? '',
        status: s.status === 'New' ? 'Pending' : (s.status ?? 'Pending'),
        registeredAt: s.submittedAt ?? '',
      });
    }

    // Team details only for approved registrations that are linked to a team
    const needTeams = [...new Set(rows.filter(r => r.status === 'Approved' && r.teamName && r.tid).map(r => r.tid))];
    const teamLists = await Promise.all(needTeams.map(tid => zite.tournamentTeams.findAll({ filters: { tournament: tid }, limit: 200 })));
    const teamsByT = new Map(needTeams.map((tid, i) => [tid, teamLists[i].records]));

    const results = rows.map(({ tid, ...r }) => {
      const t = r.status === 'Approved' && r.teamName ? teamsByT.get(tid)?.find(x => norm(x.teamName) === norm(r.teamName)) : undefined;
      return {
        ...r,
        team: t ? {
          teamName: t.teamName ?? '', captain: t.captain ?? '', group: t.group ?? '',
          players: (t.playerNames ?? '').split(',').map(n => n.trim()).filter(Boolean),
          wins: t.wins ?? 0, losses: t.losses ?? 0, points: t.points ?? 0,
        } : null,
      };
    });
    results.sort((a, b) => b.registeredAt.localeCompare(a.registeredAt));
    return { results };
  },
});
