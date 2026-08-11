import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  description: 'Lock or unlock a form submission so members cannot edit it',
  authenticated: true,
  inputSchema: z.object({
    submissionId: z.string(),
    locked: z.boolean(),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    }
    await zite.formSubmissions.update({
      id: input.submissionId,
      record: { locked: input.locked },
    });
    return { success: true };
  },
});
