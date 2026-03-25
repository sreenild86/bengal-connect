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
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    const record: Record<string, unknown> = { status: input.status };
    if (input.status === 'Reviewed') {
      record.reviewedAt = new Date().toISOString();
    } else {
      record.reviewedAt = undefined;
    }
    await FormSubmissions.update({ id: input.id, record });
    return { success: true };
  },
});
