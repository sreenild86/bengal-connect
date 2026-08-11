import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({
    pageId: z.string(),
    pageName: z.string(),
    responses: z.record(z.string()),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    await zite.formSubmissions.create({
      record: {
        formName: input.pageName,
        formId: input.pageId,
        responses: JSON.stringify(input.responses),
        submittedByEmail: context.user.email,
        submittedByUserId: context.user.id,
        submittedAt: new Date().toISOString(),
        status: 'New',
      },
    });
    return { success: true };
  },
});
