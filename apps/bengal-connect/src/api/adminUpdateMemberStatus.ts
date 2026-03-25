import { z } from 'zod';
import { createEndpoint, Members, Users, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Update member status (admin only). Approves/rejects members and manages their User account access accordingly.',
  authenticated: true,
  inputSchema: z.object({
    id: z.string(),
    status: z.enum(['Pending', 'Approved', 'Rejected']),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });

    await Members.update({ id: input.id, record: { status: input.status } });

    const member = await Members.findOne({ id: input.id });

    if (input.status === 'Approved') {
      // Ensure this member has a User record with "Member" role
      if (member?.email) {
        const nameParts = (member.fullName ?? '').trim().split(/\s+/);
        const firstName = nameParts[0] ?? '';
        const lastName = nameParts.slice(1).join(' ') || undefined;

        await Users.bulkCreate({
          records: [{ email: member.email, firstName, lastName, role: 'Member' }],
          matchOn: ['email'],
        });
      }
    } else if (input.status === 'Rejected') {
      // Delete their User account so they cannot sign in anymore
      if (member?.email) {
        const userRecord = await Users.findOne({ filters: { email: member.email } });
        if (userRecord) {
          await Users.delete({ id: userRecord.id });
        }
      }
    }

    return { success: true };
  },
});
