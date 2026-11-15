import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { enrichCurrentUser } from '../lib/currentUser';

export default createEndpoint({
  description: 'Lists every team owner application across tournaments for admins',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    owners: z.array(z.object({
      id: z.string(), name: z.string(), phone: z.string(), email: z.string(), submittedAt: z.string(),
      status: z.string(), ownedTeam: z.string(), tournamentId: z.string(), tournamentName: z.string(), sportName: z.string(), formName: z.string(),
      answers: z.array(z.object({ key: z.string(), label: z.string(), value: z.string() })),
    })),
    tournaments: z.array(z.object({ id: z.string(), name: z.string(), teams: z.array(z.string()) })),
  }),
  execute: async ({ context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only.' });

    const { records: forms } = await zite.forms.findAll({ filters: { formType: 'Team Owner Registration' }, limit: 200 });
    const formIds = forms.map(f => f.id);
    const [subLists, fieldLists, { records: tours }, { records: teams }, { records: sports }] = await Promise.all([
      Promise.all(formIds.map(id => zite.formSubmissions.findAll({ filters: { formId: id }, limit: 2000 }))),
      Promise.all(formIds.map(id => zite.formFields.findAll({ filters: { formId: id }, limit: 200 }))),
      zite.tournaments.findAll({ limit: 500, fields: ['tournamentName', 'teamOwnerFormId', 'sport'] }),
      zite.tournamentTeams.findAll({ limit: 2000, fields: ['teamName', 'tournament'] }),
      zite.sports.findAll({ limit: 100, fields: ['sportName'] }),
    ]);
    const sportName = new Map(sports.map(s => [s.id, s.sportName ?? '']));
    const tourSport = new Map(tours.map(t => [t.id, sportName.get((Array.isArray(t.sport) ? t.sport[0] : t.sport) ?? '') ?? '']));
    const labels = new Map<string, string>();
    fieldLists.forEach(l => l.records.forEach(f => labels.set(`${f.formId}:${f.fieldKey}`, f.fieldLabel ?? f.fieldKey ?? '')));
    const tourName = new Map(tours.map(t => [t.id, t.tournamentName ?? '']));
    const formTour = new Map<string, string>();
    tours.forEach(t => { if (t.teamOwnerFormId && !formTour.has(t.teamOwnerFormId)) formTour.set(t.teamOwnerFormId, t.id); });

    const owners = subLists.flatMap(l => l.records).map(s => {
      let r: Record<string, string> = {};
      try { r = JSON.parse(s.responses || '{}'); } catch { /* ignore */ }
      const tid = s.tournamentId || formTour.get(s.formId ?? '') || '';
      return {
        id: s.id, name: r.fullName ?? '', phone: r.phone ?? '', email: s.submittedByEmail ?? '',
        submittedAt: s.submittedAt ?? '', status: s.status ?? 'New', ownedTeam: s.ownedTeam ?? '',
        tournamentId: tid, tournamentName: tourName.get(tid) ?? '', sportName: tourSport.get(tid) ?? '', formName: s.formName ?? '',
        answers: Object.entries(r).filter(([k]) => k !== 'fullName' && k !== 'phone')
          .map(([k, v]) => ({ key: k, label: labels.get(`${s.formId}:${k}`) ?? k, value: String(v ?? '') })),
      };
    }).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));

    const tournaments = tours.filter(t => t.teamOwnerFormId).map(t => ({
      id: t.id, name: t.tournamentName ?? '',
      teams: teams.filter(x => (Array.isArray(x.tournament) ? x.tournament[0] : x.tournament) === t.id).map(x => x.teamName ?? '').filter(Boolean),
    }));
    return { owners, tournaments };
  },
});
