import { z } from 'zod';
import { createEndpoint, Forms, FormSubmissions, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Submit a standalone form response',
  authenticated: true,
  inputSchema: z.object({
    formId: z.string(),
    responses: z.record(z.string()),
    submitterEmail: z.string().email().optional(),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    const form = await Forms.findOne({ id: input.formId });
    if (!form) throw new ZiteError({ code: 'NOT_FOUND', message: 'Form not found' });
    if (form.visibility === 'Draft') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'This form is not accepting submissions' });
    }

    await FormSubmissions.create({
      record: {
        formName: form.formName ?? '',
        formId: input.formId,
        responses: JSON.stringify(input.responses),
        submittedByEmail: input.submitterEmail || context.user?.email,
        submittedByUserId: context.user?.id,
        submittedAt: new Date().toISOString(),
        status: 'New',
      },
    });

    return { success: true };
  },
});
