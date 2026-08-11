import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  description: 'Update the status of a form submission (New → Reviewed)',
  authenticated: true,
  inputSchema: z.object({
    id: z.string(),
    status: z.enum(['New', 'Reviewed']),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    const record: Record<string, unknown> = { status: input.status };
    if (input.status === 'Reviewed') {
      record.reviewedAt = new Date().toISOString();
    } else {
      record.reviewedAt = undefined;
    }
    await zite.formSubmissions.update({ id: input.id, record });
    return { success: true };
  },
});
