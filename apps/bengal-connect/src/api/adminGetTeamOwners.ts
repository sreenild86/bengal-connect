import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { requireOrganiser, teamNameFromAnswers } from '../lib/teamOwners';

export default createEndpoint({
  description: 'Lists team owner applications for a tournament with all their answers',
  authenticated: true,
  inputSchema: z.object({ tournamentId: z.string() }),
  outputSchema: z.object({
    owners: z.array(z.object({
      id: z.string(), name: z.string(), phone: z.string(), email: z.string(), submittedAt: z.string(),
      ownedTeam: z.string(),
      answers: z.array(z.object({ label: z.string(), value: z.string() })),
    })),
  }),
  execute: async ({ input, context }) => {
    await requireOrganiser(context);
    const t = await zite.tournaments.findOne({ id: input.tournamentId });
    if (!t) throw new ZiteError({ code: 'NOT_FOUND', message: 'Tournament not found' });
    if (!t.teamOwnerFormId) return { owners: [] };

    const [{ records: subs }, { records: fields }] = await Promise.all([
      zite.formSubmissions.findAll({ filters: { formId: t.teamOwnerFormId }, limit: 2000 }),
      zite.formFields.findAll({ filters: { formId: t.teamOwnerFormId }, limit: 200 }),
    ]);
    const labels = new Map(fields.map(f => [f.fieldKey ?? '', { label: f.fieldLabel ?? f.fieldKey ?? '', order: f.sortOrder ?? 99 }]));

    const owners0 = subs
      .filter(s => !s.tournamentId || s.tournamentId === t.id)
      .map(s => {
        let r: Record<string, string> = {};
        try { r = JSON.parse(s.responses || '{}'); } catch { /* ignore */ }
        const answers = Object.entries(r)
          .filter(([k]) => k !== 'fullName' && k !== 'phone')
          .sort(([a], [b]) => (labels.get(a)?.order ?? 99) - (labels.get(b)?.order ?? 99))
          .map(([k, v]) => ({ label: labels.get(k)?.label ?? k, value: String(v ?? '') }));
        return {
          id: s.id, name: r.fullName ?? '', phone: r.phone ?? '', email: s.submittedByEmail ?? '',
          submittedAt: s.submittedAt ?? '', ownedTeam: s.ownedTeam ?? '', answers,
        };
      })
      .sort((a, b) => a.submittedAt.localeCompare(b.submittedAt));
    const owners = await Promise.all(owners0.map(async o => o.ownedTeam ? o : { ...o, ownedTeam: await teamNameFromAnswers(t.teamOwnerFormId, subs.find(s => s.id === o.id)?.responses) }));
    return { owners };
  },
});
