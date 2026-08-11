import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  description: 'Super Admin only: change a user role (Member ↔ Admin). Cannot change Super Admin roles.',
  authenticated: true,
  inputSchema: z.object({
    userId: z.string(),
    newRole: z.enum(['Member', 'Admin']),
  }),
  outputSchema: z.object({ success: z.boolean(), message: z.string() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    // ─── LAYER 1: Context role check ───
    if (context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Only Super Admins can change user roles' });
    }

    // ─── LAYER 2: Re-verify caller is STILL Super Admin in DB (prevents stale token attacks) ───
    const callerUser = await zite.users.findOne({ id: context.user.id });
    if (!callerUser || callerUser.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Caller is not a verified Super Admin' });
    }

    // ─── LAYER 3: Cannot change your own role ───
    if (input.userId === context.user.id) {
      throw new ZiteError({ code: 'BAD_REQUEST', message: 'Cannot change your own role' });
    }

    // ─── LAYER 4: Fetch target and block ANY change to a Super Admin ───
    const targetUser = await zite.users.findOne({ id: input.userId });
    if (!targetUser) throw new ZiteError({ code: 'NOT_FOUND', message: 'User not found' });

    if (targetUser.role === 'Super Admin') {
      // Log the failed attempt
      const actorName = [context.user.firstName, context.user.lastName].filter(Boolean).join(' ') || context.user.email;
      await zite.adminActivityLog.create({
        record: {
          action: 'BLOCKED: Super Admin Role Change Attempt',
          actorName,
          actorEmail: context.user.email,
          actorRole: 'Super Admin',
          targetType: 'User',
          targetName: targetUser.email ?? targetUser.id,
          details: `SECURITY: Blocked attempt to change Super Admin role for ${targetUser.email}. This action is not allowed.`,
          performedAt: new Date().toISOString(),
        },
      });
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Super Admin roles are immutable and cannot be changed by anyone' });
    }

    // ─── LAYER 5: Verify newRole is NEVER 'Super Admin' (enum already blocks, but defense-in-depth) ───
    if ((input.newRole as string) === 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Cannot assign Super Admin role through this endpoint' });
    }

    const oldRole = targetUser.role ?? 'Member';
    await zite.users.update({ id: input.userId, record: { role: input.newRole } });

    // Log the successful activity
    const actorName = [context.user.firstName, context.user.lastName].filter(Boolean).join(' ') || context.user.email;
    await zite.adminActivityLog.create({
      record: {
        action: 'Role Changed',
        actorName,
        actorEmail: context.user.email,
        actorRole: 'Super Admin',
        targetType: 'User',
        targetName: targetUser.email ?? targetUser.id,
        details: `Changed role from "${oldRole}" to "${input.newRole}" for ${targetUser.email}`,
        performedAt: new Date().toISOString(),
      },
    });

    return { success: true, message: `Role changed from ${oldRole} to ${input.newRole}` };
  },
});
