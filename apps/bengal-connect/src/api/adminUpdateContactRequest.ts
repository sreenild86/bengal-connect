import { z } from 'zod';
import { createEndpoint, ContactRequests, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  description: 'Approve or reject a contact request (admin only)',
  inputSchema: z.object({
    id: z.string(),
    status: z.enum(['Approved', 'Rejected']),
    adminNotes: z.string().optional(),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    }

    await ContactRequests.update({
      id: input.id,
      record: {
        status: input.status,
        adminNotes: input.adminNotes ?? '',
      },
    });

    return { success: true };
  },
});
