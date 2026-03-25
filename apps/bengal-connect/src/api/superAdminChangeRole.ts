import { z } from 'zod';
import { createEndpoint, Users, AdminActivityLog, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Super Admin only: change a user role (Member ↔ Admin). Cannot change Super Admin roles.',
  authenticated: true,
  inputSchema: z.object({
    userId: z.string(),
    newRole: z.enum(['Member', 'Admin']),
  }),
  outputSchema: z.object({ success: z.boolean(), message: z.string() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Only Super Admins can change user roles' });
    }

    const targetUser = await Users.findOne({ id: input.userId });
    if (!targetUser) throw new ZiteError({ code: 'NOT_FOUND', message: 'User not found' });

    if (targetUser.role === 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Cannot change the role of a Super Admin' });
    }

    if (targetUser.id === context.user.id) {
      throw new ZiteError({ code: 'BAD_REQUEST', message: 'Cannot change your own role' });
    }

    const oldRole = targetUser.role ?? 'Member';
    await Users.update({ id: input.userId, record: { role: input.newRole } });

    // Log the activity
    const actorName = [context.user.firstName, context.user.lastName].filter(Boolean).join(' ') || context.user.email;
    await AdminActivityLog.create({
      record: {
        action: 'Role Changed',
        actorName,
        actorEmail: context.user.email,
        actorRole: context.user.role,
        targetType: 'User',
        targetName: targetUser.email ?? targetUser.id,
        details: `Changed role from "${oldRole}" to "${input.newRole}" for ${targetUser.email}`,
        performedAt: new Date().toISOString(),
      },
    });

    return { success: true, message: `Role changed from ${oldRole} to ${input.newRole}` };
  },
});
