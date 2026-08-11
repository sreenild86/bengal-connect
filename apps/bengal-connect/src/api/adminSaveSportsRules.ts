import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({
    sportId: z.string(),
    rules: z.string(),
    action: z.enum(['save', 'approve']),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    const isAdmin = context.user.role === 'Admin' || context.user.role === 'Super Admin';
    const member = await zite.members.findOne({ filters: { email: context.user.email } });
    const customRoles = member?.customRole ? member.customRole.split(',').map(s => s.trim()).filter(Boolean) : [];
    const isOrganiser = customRoles.some(r => r.toLowerCase().includes('organiser') || r.toLowerCase().includes('organizer') || r.toUpperCase().includes('TO'));

    if (!isAdmin && !isOrganiser) throw new ZiteError({ code: 'FORBIDDEN', message: 'Access denied.' });

    const sport = await zite.sports.findOne({ id: input.sportId });
    if (!sport) throw new ZiteError({ code: 'NOT_FOUND', message: 'Sport not found.' });

    if (input.action === 'approve') {
      // Only admins can approve
      if (!isAdmin) throw new ZiteError({ code: 'FORBIDDEN', message: 'Only admins can approve rules.' });
      await zite.sports.update({ id: input.sportId, record: { rulesStatus: 'Approved' } });

      await zite.adminActivityLog.create({
        record: {
          action: 'Approved Sport Rules',
          details: `Approved rules for ${sport.sportName}`,
          actorEmail: context.user.email,
          actorName: member?.fullName ?? context.user.email,
          actorRole: context.user.role ?? '',
          targetType: 'Sport Rules',
          targetName: sport.sportName ?? '',
          performedAt: new Date().toISOString(),
        },
      });
    } else {
      // Organisers save as Pending Approval, admins save as Approved directly
      const status = isAdmin ? 'Approved' : 'Pending Approval';
      await zite.sports.update({
        id: input.sportId,
        record: {
          rules: input.rules,
          rulesStatus: status,
          rulesUpdatedBy: member?.fullName ?? context.user.email,
        },
      });

      await zite.adminActivityLog.create({
        record: {
          action: isAdmin ? 'Updated & Approved Sport Rules' : 'Submitted Sport Rules for Approval',
          details: `${sport.sportName} rules ${isAdmin ? 'updated' : 'submitted for approval'}`,
          actorEmail: context.user.email,
          actorName: member?.fullName ?? context.user.email,
          actorRole: context.user.role ?? '',
          targetType: 'Sport Rules',
          targetName: sport.sportName ?? '',
          performedAt: new Date().toISOString(),
        },
      });
    }

    return { success: true };
  },
});
