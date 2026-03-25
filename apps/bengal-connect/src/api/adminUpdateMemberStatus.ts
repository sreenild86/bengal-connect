import { z } from 'zod';
import { createEndpoint, Members, Users, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Update member status (admin only). When approved, creates/updates a Users record.',
  authenticated: true,
  inputSchema: z.object({
    id: z.string(),
    status: z.enum(['Pending', 'Approved', 'Rejected']),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });

    await Members.update({ id: input.id, record: { status: input.status } });

    // When approving, ensure this member has a User record with "Member" role
    if (input.status === 'Approved') {
      const member = await Members.findOne({ id: input.id });
      if (member?.email) {
        // Parse name into first/last
        const nameParts = (member.fullName ?? '').trim().split(/\s+/);
        const firstName = nameParts[0] ?? '';
        const lastName = nameParts.slice(1).join(' ') || undefined;

        // Upsert — create if not exists, update role if they already have a user account
        await Users.bulkCreate({
          records: [{
            email: member.email,
            firstName,
            lastName,
            role: 'Member',
          }],
          matchOn: ['email'],
        });
      }
    }

    return { success: true };
  },
});
