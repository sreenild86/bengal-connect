import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  description: 'Update a form submission made by the current user — only allowed while status is New (not yet reviewed)',
  authenticated: true,
  inputSchema: z.object({
    submissionId: z.string(),
    responses: z.record(z.string()),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    const { email, id: userId } = context.user;

    const submission = await zite.formSubmissions.findOne({ id: input.submissionId });
    if (!submission) throw new ZiteError({ code: 'NOT_FOUND', message: 'Submission not found.' });

    // Ownership check
    const ownsIt =
      (userId && submission.submittedByUserId === userId) ||
      (submission.submittedByEmail === email);
    if (!ownsIt) throw new ZiteError({ code: 'FORBIDDEN', message: 'You can only edit your own submissions.' });

    // Cannot edit locked submissions
    if (submission.locked) {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'This submission has been locked by an admin and cannot be edited.' });
    }

    // Cannot edit already-reviewed submissions
    if (submission.status === 'Reviewed') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'This submission has already been reviewed and cannot be edited.' });
    }

    await zite.formSubmissions.update({
      id: input.submissionId,
      record: {
        responses: JSON.stringify(input.responses),
        submittedAt: new Date().toISOString(),
      },
    });

    return { success: true };
  },
});
