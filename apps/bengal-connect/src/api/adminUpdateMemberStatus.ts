import { z } from 'zod';
import { createEndpoint, Members } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Update member status (admin only)',
  authenticated: true,
  inputSchema: z.object({
    id: z.string(),
    status: z.enum(['Pending', 'Approved', 'Rejected']),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin') throw new Error('Access denied');
    await Members.update({ id: input.id, record: { status: input.status } });
    return { success: true };
  },
});
