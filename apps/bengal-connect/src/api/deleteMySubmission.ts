import { z } from 'zod';
import { createEndpoint, FormSubmissions, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Delete a form submission made by the current user',
  authenticated: true,
  inputSchema: z.object({ submissionId: z.string() }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    const sub = await FormSubmissions.findOne({ id: input.submissionId });
    if (!sub) throw new ZiteError({ code: 'NOT_FOUND', message: 'Submission not found.' });

    const ownsIt =
      sub.submittedByEmail === context.user.email ||
      sub.submittedByUserId === context.user.id;
    if (!ownsIt) throw new ZiteError({ code: 'FORBIDDEN', message: 'You can only delete your own submissions.' });

    if (sub.locked) {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'This submission has been locked by an admin and cannot be deleted.' });
    }

    await FormSubmissions.delete({ id: input.submissionId });
    return { success: true };
  },
});
