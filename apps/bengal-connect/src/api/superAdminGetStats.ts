import { z } from 'zod';
import { createEndpoint, Users, Members, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Super Admin: get lightweight stats only',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    totalUsers: z.number(),
    admins: z.number(),
    totalApprovedMembers: z.number(),
    pendingMembers: z.number(),
  }),
  execute: async ({ context }) => {
    if (context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Super Admins only' });
    }

    const [usersRes, membersRes] = await Promise.all([
      Users.findAll({ fields: ['id', 'role'], limit: 2000 }),
      Members.findAll({ fields: ['id', 'status'], limit: 2000 }),
    ]);

    return {
      totalUsers: usersRes.records.length,
      admins: usersRes.records.filter(u => u.role === 'Admin').length,
      totalApprovedMembers: membersRes.records.filter(m => m.status === 'Approved').length,
      pendingMembers: membersRes.records.filter(m => m.status === 'Pending').length,
    };
  },
});
