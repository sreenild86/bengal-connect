import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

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
    await enrichCurrentUser(context);
    const form = await zite.forms.findOne({ id: input.formId });
    if (!form) throw new ZiteError({ code: 'NOT_FOUND', message: 'Form not found' });
    if (form.visibility === 'Draft') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'This form is not accepting submissions' });
    }

    const email = input.submitterEmail || context.user?.email || '';

    // If form is linked to an event, route as event registration
    const linkedEventId = Array.isArray(form.linkedEvent) ? form.linkedEvent[0] : (form.linkedEvent ?? '');
    if (linkedEventId && form.formType === 'Event Registration') {
      // Look up member info
      const member = email ? await zite.members.findOne({ filters: { email, status: 'Approved' } }) : undefined;
      const fullName = member?.fullName ?? input.responses.fullName ?? email;
      const phone = member?.phone ?? input.responses.phone ?? '';
      const entryPassId = 'EP-' + Math.random().toString(36).substring(2, 8).toUpperCase();

      await zite.eventRegistrations.create({
        record: {
          fullName,
          email,
          phone,
          event: linkedEventId,
          registeredAt: new Date().toISOString(),
          status: 'Pending',
          customResponses: JSON.stringify(input.responses),
          numberOfPeople: 1,
          entryPassId,
          registrationType: member ? 'Member' : 'Guest',
        },
      });

      return { success: true };
    }

    await zite.formSubmissions.create({
      record: {
        formName: form.formName ?? '',
        formId: input.formId,
        responses: JSON.stringify(input.responses),
        submittedByEmail: email,
        submittedByUserId: context.user?.id,
        submittedAt: new Date().toISOString(),
        status: 'New',
      },
    });

    return { success: true };
  },
});
