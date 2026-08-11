import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  description: 'Update member status (admin only). Approves/rejects members and manages their User account access accordingly.',
  authenticated: true,
  inputSchema: z.object({
    id: z.string(),
    status: z.enum(['Pending', 'Approved', 'Rejected']),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });

    await zite.members.update({ id: input.id, record: { status: input.status } });

    const member = await zite.members.findOne({ id: input.id });

    if (input.status === 'Approved') {
      // Ensure this member has a User record with "Member" role
      if (member?.email) {
        const nameParts = (member.fullName ?? '').trim().split(/\s+/);
        const firstName = nameParts[0] ?? '';
        const lastName = nameParts.slice(1).join(' ') || undefined;

        await zite.users.bulkCreate({
          records: [{ email: member.email, firstName, lastName, role: 'Member' }],
          matchOn: ['email'],
        });
      }
    } else if (input.status === 'Rejected') {
      // Delete their User account so they cannot sign in anymore
      if (member?.email) {
        const userRecord = await zite.users.findOne({ filters: { email: member.email } });
        if (userRecord) {
          await zite.users.delete({ id: userRecord.id });
        }
      }
    }

    // Log activity
    const actorName = [context.user.firstName, context.user.lastName].filter(Boolean).join(' ') || context.user.email;
    zite.adminActivityLog.create({
      record: {
        action: `Member ${input.status}`,
        actorName,
        actorEmail: context.user.email,
        actorRole: context.user.role ?? 'Admin',
        targetType: 'Member',
        targetName: member?.fullName ?? member?.email ?? input.id,
        details: `Changed member status to "${input.status}"`,
        performedAt: new Date().toISOString(),
      },
    }).catch(() => {});

    return { success: true };
  },
});
