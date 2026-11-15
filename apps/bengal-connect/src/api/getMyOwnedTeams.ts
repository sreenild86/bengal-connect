import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';
import { teamNameFromAnswers } from '../lib/teamOwners';

export default createEndpoint({
  description: 'Shows the signed-in team owner their teams and players',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    teams: z.array(z.object({
      id: z.string(), tournamentId: z.string(), tournamentName: z.string(), status: z.string(), teamName: z.string(),
      players: z.array(z.object({ name: z.string(), position: z.string(), phone: z.string() })),
    })),
  }),
  execute: async ({ context }) => {
    const { records: forms } = await zite.forms.findAll({ filters: { formType: 'Team Owner Registration' }, limit: 200, fields: ['formName'] });
    const formIds = new Set(forms.map(f => f.id));
    const [byId, byEmail] = await Promise.all([
      zite.formSubmissions.findAll({ filters: { submittedByUserId: context.user.id }, limit: 200 }),
      zite.formSubmissions.findAll({ filters: { submittedByEmail: context.user.email }, limit: 200 }),
    ]);
    const subs = new Map([...byId.records, ...byEmail.records].filter(s => formIds.has(s.formId ?? '')).map(s => [s.id, s]));
    if (subs.size === 0) return { teams: [] };

    const { records: tours } = await zite.tournaments.findAll({ limit: 500, fields: ['tournamentName', 'teamOwnerFormId'] });
    const result: { id: string; tournamentId: string; tournamentName: string; status: string; teamName: string; players: { name: string; position: string; phone: string }[] }[] = [];
    for (const s of subs.values()) {
      const tid = s.tournamentId || tours.find(t => t.teamOwnerFormId === s.formId)?.id || '';
      const tName = tours.find(t => t.id === tid)?.tournamentName ?? s.formName ?? '';
      let players: { name: string; position: string; phone: string }[] = [];
      const ownedTeam = s.ownedTeam || await teamNameFromAnswers(s.formId, s.responses);
      if (ownedTeam && tid) {
        const [{ records: teams }, { records: parts }] = await Promise.all([
          zite.tournamentTeams.findAll({ filters: { tournament: tid }, limit: 200 }),
          zite.tournamentParticipants.findAll({ filters: { tournament: tid }, limit: 2000 }),
        ]);
        const team = teams.find(t => (t.teamName ?? '').toLowerCase() === ownedTeam.toLowerCase());
        const names = new Set((team?.playerNames ?? '').split(',').map(n => n.trim().toLowerCase()).filter(Boolean));
        players = parts
          .filter(p => p.status !== 'Rejected' && ((p.assignedTeam ?? '').toLowerCase() === ownedTeam.toLowerCase() || names.has((p.memberName ?? '').toLowerCase())))
          .map(p => ({ name: p.memberName ?? '', position: p.playingPosition ?? '', phone: p.phone ?? '' }));
      }
      result.push({ id: s.id, tournamentId: tid, tournamentName: tName, status: s.status ?? 'New', teamName: ownedTeam, players });
    }
    return { teams: result };
  },
});
