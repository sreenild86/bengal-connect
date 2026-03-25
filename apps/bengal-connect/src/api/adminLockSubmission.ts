import { z } from 'zod';
import { createEndpoint, FormSubmissions, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Lock or unlock a form submission so members cannot edit it',
  authenticated: true,
  inputSchema: z.object({
    submissionId: z.string(),
    locked: z.boolean(),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    }
    await FormSubmissions.update({
      id: input.submissionId,
      record: { locked: input.locked },
    });
    return { success: true };
  },
});
