import { z } from 'zod';
import { createEndpoint, FormSubmissions, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Update the status of a form submission (New → Reviewed)',
  authenticated: true,
  inputSchema: z.object({
    id: z.string(),
    status: z.enum(['New', 'Reviewed']),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    await FormSubmissions.update({ id: input.id, record: { status: input.status } });
    return { success: true };
  },
});
