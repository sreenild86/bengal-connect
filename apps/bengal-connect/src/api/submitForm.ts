import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  description: 'Submit a standalone form response',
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

    if (form.visibility === 'Members Only' && !context.user) {
      throw new ZiteError({ code: 'UNAUTHORIZED', message: 'Please sign in to submit this form' });
    }
    if (form.maxSubmissions) {
      const { records: subs } = await zite.formSubmissions.findAll({ filters: { formId: form.id }, limit: 2000 });
      if (subs.length >= form.maxSubmissions) {
        throw new ZiteError({ code: 'CONFLICT', message: 'Registrations are full for this form.' });
      }
    }

    const email = context.user?.email || input.submitterEmail || '';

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

    // Name & phone come from the signed-in member's profile; guests type them in
    const responses = { ...input.responses };
    if (form.formType === 'Team Owner Registration') {
      const m = context.user?.email ? await zite.members.findOne({ filters: { email: context.user.email } }) : undefined;
      const name = m?.fullName || [context.user?.firstName, context.user?.lastName].filter(Boolean).join(' ') || responses.fullName || '';
      const phone = m?.phone || responses.phone || '';
      if (!name.trim() || !phone.trim()) throw new ZiteError({ code: 'BAD_REQUEST', message: 'Name and phone number are required.' });
      responses.fullName = name;
      responses.phone = phone;
    }

    await zite.formSubmissions.create({
      record: {
        formName: form.formName ?? '',
        formId: input.formId,
        responses: JSON.stringify(responses),
        submittedByEmail: email,
        submittedByUserId: context.user?.id,
        submittedAt: new Date().toISOString(),
        status: 'New',
      },
    });

    return { success: true };
  },
});
