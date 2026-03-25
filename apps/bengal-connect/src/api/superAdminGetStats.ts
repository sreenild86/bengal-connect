import { z } from 'zod';
import { createEndpoint, Users, Members, ZiteError } from 'zite-integrations-backend-sdk';
import { paginateAll } from '../lib/dbHelpers';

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

    // Paginate through all users and members to get accurate counts
    const [allUsers, allMembers] = await Promise.all([
      paginateAll(({ offset, limit }) =>
        Users.findAll({ fields: ['id', 'role'], limit, offset })
      ),
      paginateAll(({ offset, limit }) =>
        Members.findAll({ fields: ['id', 'status'], limit, offset })
      ),
    ]);

    return {
      totalUsers: allUsers.length,
      admins: allUsers.filter(u => u.role === 'Admin').length,
      totalApprovedMembers: allMembers.filter(m => m.status === 'Approved').length,
      pendingMembers: allMembers.filter(m => m.status === 'Pending').length,
    };
  },
});
