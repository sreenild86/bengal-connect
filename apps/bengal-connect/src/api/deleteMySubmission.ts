import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  description: 'Delete a form submission made by the current user',
  authenticated: true,
  inputSchema: z.object({ submissionId: z.string() }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    const sub = await zite.formSubmissions.findOne({ id: input.submissionId });
    if (!sub) throw new ZiteError({ code: 'NOT_FOUND', message: 'Submission not found.' });

    const ownsIt =
      sub.submittedByEmail === context.user.email ||
      sub.submittedByUserId === context.user.id;
    if (!ownsIt) throw new ZiteError({ code: 'FORBIDDEN', message: 'You can only delete your own submissions.' });

    if (sub.locked) {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'This submission has been locked by an admin and cannot be deleted.' });
    }

    await zite.formSubmissions.delete({ id: input.submissionId });
    return { success: true };
  },
});
