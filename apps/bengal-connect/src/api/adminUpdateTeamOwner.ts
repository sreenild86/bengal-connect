import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { enrichCurrentUser } from '../lib/currentUser';
import { teamNameFromAnswers, ensureTournamentTeam, assertTeamFree } from '../lib/teamOwners';

export default createEndpoint({
  description: 'Lets admins approve a team owner and edit their team or details',
  authenticated: true,
  inputSchema: z.object({
    id: z.string(),
    status: z.enum(['New', 'Approved', 'Rejected']).optional(),
    ownedTeam: z.string().optional(),
    tournamentId: z.string().optional(),
    responses: z.record(z.string()).optional(),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only.' });
    const sub = await zite.formSubmissions.findOne({ id: input.id });
    if (!sub) throw new ZiteError({ code: 'NOT_FOUND', message: 'Application not found' });

    const record: Record<string, unknown> = {};
    if (input.status) { record.status = input.status; record.reviewedAt = new Date().toISOString(); }
    if (input.ownedTeam !== undefined) record.ownedTeam = input.ownedTeam || null;
    if (input.tournamentId) record.tournamentId = input.tournamentId;
    if (input.responses) {
      let cur: Record<string, string> = {};
      try { cur = JSON.parse(sub.responses || '{}'); } catch { /* ignore */ }
      record.responses = JSON.stringify({ ...cur, ...input.responses });
    }
    // On approval, use the team name the owner provided if no team was linked yet
    if (input.status === 'Approved' && !input.ownedTeam && !sub.ownedTeam) {
      const name = await teamNameFromAnswers(sub.formId, (record.responses as string) ?? sub.responses);
      if (name) record.ownedTeam = name;
    }
    const tid = (record.tournamentId as string) || sub.tournamentId
      || (sub.formId ? (await zite.tournaments.findAll({ filters: { teamOwnerFormId: sub.formId }, limit: 1, fields: ['tournamentName'] })).records[0]?.id : undefined);
    if (tid && !record.tournamentId && !sub.tournamentId) record.tournamentId = tid;
    if (record.ownedTeam) await assertTeamFree(input.id, tid, record.ownedTeam as string);
    await zite.formSubmissions.update({ id: input.id, record });
    const team = (record.ownedTeam as string) || '';
    if (tid && team) await ensureTournamentTeam(tid, team);
    return { success: true };
  },
});
