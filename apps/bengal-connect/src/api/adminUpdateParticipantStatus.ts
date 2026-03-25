import { z } from 'zod';
import { createEndpoint, TournamentParticipants, Members, ZiteError, AdminActivityLog } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({
    id: z.string(),
    status: z.enum(['Approved', 'Rejected']),
    assignedTeam: z.string().optional(),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    const isAdmin = context.user.role === 'Admin' || context.user.role === 'Super Admin';
    const member = await Members.findOne({ filters: { email: context.user.email } });
    const customRoles = member?.customRole ? member.customRole.split(',').map(s => s.trim()).filter(Boolean) : [];
    const isOrganiser = customRoles.some(r => r.toLowerCase().includes('organiser') || r.toLowerCase().includes('organizer') || r.toUpperCase().includes('TO'));
    if (!isAdmin && !isOrganiser) throw new ZiteError({ code: 'FORBIDDEN', message: 'Access denied.' });

    const record: Record<string, unknown> = { status: input.status };
    if (input.assignedTeam !== undefined) record.assignedTeam = input.assignedTeam;

    await TournamentParticipants.update({ id: input.id, record });

    const participant = await TournamentParticipants.findOne({ id: input.id });
    await AdminActivityLog.create({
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
