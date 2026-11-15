import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

const last10 = (s?: string | null) => (s ?? '').replace(/\D/g, '').slice(-10);
const mask = (n?: string) => (n ?? '').split(' ').filter(Boolean).map(w => w[0] + '•'.repeat(Math.max(1, w.length - 1))).join(' ');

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
    })),
  }),
  execute: async ({ input }) => {
    const phone = last10(input.phone);
    if (phone.length < 10) throw new ZiteError({ code: 'BAD_REQUEST', message: 'Enter a valid 10-digit phone number.', userFacingMessage: 'Enter a valid 10-digit phone number.' });

    const [{ records: tournaments }, { records: parts }] = await Promise.all([
      zite.tournaments.findAll({ limit: 500, fields: ['tournamentName', 'teamOwnerFormId'] }),
      zite.tournamentParticipants.findAll({ filters: { isGuest: true }, limit: 2000, fields: ['memberName', 'phone', 'tournament', 'status', 'registrationType', 'teamName', 'registeredAt'] }),
    ]);
    const tName = new Map(tournaments.map(t => [t.id, t.tournamentName ?? 'Tournament']));
    const first = (v?: string | string[]) => (Array.isArray(v) ? v[0] : v) ?? '';

    const results: { kind: 'Player' | 'Team' | 'Team Owner'; tournamentName: string; name: string; teamName: string; status: string; registeredAt: string }[] = parts
      .filter(p => last10(p.phone) === phone)
      .map(p => ({
        kind: p.registrationType === 'Individual' ? 'Player' as const : 'Team' as const,
        tournamentName: tName.get(first(p.tournament)) ?? 'Tournament',
        name: mask(p.memberName),
        teamName: p.teamName ?? '',
        status: p.status ?? 'Pending',
        registeredAt: p.registeredAt ?? '',
      }));

    const formIds = [...new Set(tournaments.map(t => t.teamOwnerFormId).filter(Boolean) as string[])];
    const subs = await Promise.all(formIds.map(id => zite.formSubmissions.findAll({ filters: { formId: id }, limit: 2000, fields: ['responses', 'status', 'tournamentId', 'ownedTeam', 'submittedAt'] })));
    for (const s of subs.flatMap(r => r.records)) {
      let resp: Record<string, string> = {};
      try { resp = JSON.parse(s.responses || '{}'); } catch { /* ignore */ }
      if (last10(resp.phone) !== phone) continue;
      results.push({
        kind: 'Team Owner',
        tournamentName: tName.get(s.tournamentId ?? '') ?? 'Tournament',
        name: mask(resp.fullName),
        teamName: s.ownedTeam ?? '',
        status: s.status === 'New' ? 'Pending' : (s.status ?? 'Pending'),
        registeredAt: s.submittedAt ?? '',
      });
    }
    results.sort((a, b) => b.registeredAt.localeCompare(a.registeredAt));
    return { results };
  },
});
