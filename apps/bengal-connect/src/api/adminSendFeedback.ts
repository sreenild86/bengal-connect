import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  description: 'Admin sends a feedback / thank-you note on a form submission',
  authenticated: true,
  inputSchema: z.object({
    id: z.string(),
    note: z.string(),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });

    const existing = await zite.formSubmissions.findOne({ id: input.id });
    if (!existing) throw new ZiteError({ code: 'NOT_FOUND', message: 'Submission not found' });

    const now = new Date().toISOString();
    const record: Record<string, unknown> = {
      adminNote: input.note,
      noteUpdatedAt: now, // always stamp so member gets notified on send AND update
    };

    // Auto-mark as Reviewed when a note is sent
    if (existing.status !== 'Reviewed') {
      record.status = 'Reviewed';
      record.reviewedAt = now;
    }

    await zite.formSubmissions.update({ id: input.id, record });
    return { success: true };
  },
});
