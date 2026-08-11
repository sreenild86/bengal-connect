import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  description: 'Admin: approve, reject, or update a story',
  authenticated: true,
  inputSchema: z.object({
    id: z.string(),
    status: z.enum(['Published', 'Rejected', 'Pending']),
    adminNote: z.string().optional(),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only.' });

    await zite.stories.update({
      id: input.id,
      record: {
        status: input.status,
        adminNote: input.adminNote ?? '',
      },
    });

    return { success: true };
  },
});
