import { z } from 'zod';
import { createEndpoint, InfluencerRequests, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({
    id: z.string(),
    status: z.enum(['Approved', 'Rejected']),
    adminNotes: z.string().optional(),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Admin access required.' });
    }

    await InfluencerRequests.update({
      id: input.id,
      record: {
        status: input.status,
        adminNotes: input.adminNotes ?? undefined,
      },
    });

    return { success: true };
  },
});
