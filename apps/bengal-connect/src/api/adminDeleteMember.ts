import { z } from 'zod';
import { createEndpoint, Members, Users, AdminActivityLog, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Delete a member registration (admin only). Also removes the corresponding Users record.',
  authenticated: true,
  inputSchema: z.object({ id: z.string() }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });

    // Fetch the member first to get their email
    const member = await Members.findOne({ id: input.id });

    // Delete the member record
    await Members.delete({ id: input.id });

    // Also delete the corresponding User record (if one exists)
    if (member?.email) {
      const user = await Users.findOne({ filters: { email: member.email } });
      if (user) {
        await Users.delete({ id: user.id });
      }
    }

    // Log activity
    const actorName = [context.user.firstName, context.user.lastName].filter(Boolean).join(' ') || context.user.email;
    AdminActivityLog.create({
      record: {
        action: 'Member Deleted',
        actorName,
        actorEmail: context.user.email,
        actorRole: context.user.role ?? 'Admin',
        targetType: 'Member',
        targetName: member?.fullName ?? member?.email ?? input.id,
        details: `Deleted member ${member?.fullName ?? ''} (${member?.email ?? ''})`,
        performedAt: new Date().toISOString(),
      },
    }).catch(() => {});

    return { success: true };
  },
});
