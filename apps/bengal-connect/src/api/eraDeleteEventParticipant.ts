import { z } from 'zod';
import { createEndpoint, EventRegistrations, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({ id: z.string() }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin')
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Only admins can delete participants.' });
    await EventRegistrations.delete({ id: input.id });
    return { success: true };
  },
});
