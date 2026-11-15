import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({
    id: z.string(),
    status: z.enum(['Approved', 'Rejected']),
    assignedTeam: z.string().optional(),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    const isAdmin = context.user.role === 'Admin' || context.user.role === 'Super Admin';
    const member = await zite.members.findOne({ filters: { email: context.user.email } });
    const customRoles = member?.customRole ? member.customRole.split(',').map(s => s.trim()).filter(Boolean) : [];
    const isOrganiser = customRoles.some(r => r.toLowerCase().includes('organiser') || r.toLowerCase().includes('organizer') || r.toUpperCase().includes('TO'));
    if (!isAdmin && !isOrganiser) throw new ZiteError({ code: 'FORBIDDEN', message: 'Access denied.' });

    const record: Record<string, unknown> = { status: input.status };
    if (input.assignedTeam !== undefined) record.assignedTeam = input.assignedTeam;

    // Approved team registrations become a real Team in the tournament
    const before = await zite.tournamentParticipants.findOne({ id: input.id });
    const tid = Array.isArray(before?.tournament) ? before?.tournament[0] : before?.tournament;
    const teamName = before?.teamName?.trim();
    if (input.status === 'Approved' && before?.registrationType === 'Team' && teamName && tid) {
      let players: { name?: string }[] = [];
      try { players = JSON.parse(before.teamPlayers || '[]'); } catch { /* ignore */ }
      const playerNames = players.map(p => (p.name ?? '').trim()).filter(Boolean).join(', ');
      const { records: teams } = await zite.tournamentTeams.findAll({ filters: { tournament: tid }, limit: 200, fields: ['teamName'] });
      const existing = teams.find(t => (t.teamName ?? '').trim().toLowerCase() === teamName.toLowerCase());
      if (existing) {
        await zite.tournamentTeams.update({ id: existing.id, record: { playerNames, captain: before.memberName ?? '' } });
      } else {
        await zite.tournamentTeams.create({ record: { teamName, tournament: tid, playerNames, captain: before.memberName ?? '', wins: 0, losses: 0, points: 0 } });
      }
      record.assignedTeam = teamName;
    }

    await zite.tournamentParticipants.update({ id: input.id, record });

    const participant = before;
    await zite.adminActivityLog.create({
      record: {
        action: `${input.status} Tournament Participant`,
        details: `${participant?.memberName ?? 'Unknown'} — ${input.status}`,
        actorEmail: context.user.email,
        actorName: context.user.firstName ?? context.user.email,
        actorRole: context.user.role ?? '',
        targetType: 'Tournament Participant',
        targetName: participant?.memberName ?? 'Unknown',
        performedAt: new Date().toISOString(),
      },
    });

    return { success: true };
  },
});
