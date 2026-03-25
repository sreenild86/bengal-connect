import { z } from 'zod';
import { createEndpoint, EventHistory, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Delete an archived history record',
  authenticated: true,
  inputSchema: z.object({ id: z.string() }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    }
    await EventHistory.delete({ id: input.id });
    return { success: true };
  },
});
