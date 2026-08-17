import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  description: 'Register for an event with dynamic form field values',
  authenticated: true,
  inputSchema: z.object({
    eventId: z.string(),
    fieldValues: z.record(z.string()),
  }),
  outputSchema: z.object({ success: z.boolean(), message: z.string() }),
  execute: async ({ input, context }) => {
    const event = await zite.events.findOne({ id: input.eventId });
    if (!event) throw new Error('Event not found');

    const { fieldValues } = input;

    // Auto-fetch member details for logged-in users
    let memberFullName = '';
    let memberPhone = '';
    if (context.user?.email) {
      const member = await zite.members.findOne({
        filters: { email: context.user.email, status: 'Approved' },
        fields: ['fullName', 'phone'],
      });
      if (member) {
        memberFullName = member.fullName ?? '';
        memberPhone = member.phone ?? '';
      }
    }

    // Look for email value flexibly: by fieldKey 'email', or any field with type Email
    let email = fieldValues['email'] ?? context.user?.email ?? '';

    // If not found by standard key, try to find from form fields by type
    if (!email && event.registrationFormId) {
      const formFieldsRes = await zite.formFields.findAll({
        filters: { formId: event.registrationFormId, fieldType: 'Email' },
        limit: 5,
      });
      for (const ff of formFieldsRes.records) {
        const key = ff.fieldKey ?? '';
        if (key && fieldValues[key]) {
          email = fieldValues[key];
          break;
        }
      }
    }

    // If still no email, scan all values for something that looks like an email
    if (!email) {
      const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      for (const val of Object.values(fieldValues)) {
        if (typeof val === 'string' && emailPattern.test(val)) {
          email = val;
          break;
        }
      }
    }

    // Use member profile data when available, fall back to form values
    const fullName =
      memberFullName ||
      (fieldValues['fullName'] ?? fieldValues['name'] ?? fieldValues['Full Name'] ?? 'Guest');
    const phone = memberPhone || (fieldValues['phone'] ?? fieldValues['Phone'] ?? '');

    // Check for duplicate registration (only if we have email)
    if (email) {
      const existingRes = await zite.eventRegistrations.findAll({
        filters: { email },
        limit: 100,
      });
      const alreadyRegistered = existingRes.records.some(r => {
        const evtField = r.event;
        if (Array.isArray(evtField)) return evtField.includes(input.eventId);
        return evtField === input.eventId;
      });
      if (alreadyRegistered) {
        return { success: false, message: 'You are already registered for this event.' };
      }
    }

    // Separate standard fields from custom
    const standardKeys = new Set(['fullName', 'name', 'Full Name', 'email', 'phone', 'Phone']);
    const customData: Record<string, string> = {};
    for (const [k, v] of Object.entries(fieldValues)) {
      if (!standardKeys.has(k) && v) customData[k] = String(v);
    }

    await zite.eventRegistrations.create({
      record: {
        fullName,
        email: email || undefined,
        phone: phone || undefined,
        event: input.eventId,
        registeredAt: new Date().toISOString(),
        status: 'Confirmed',
        customResponses: Object.keys(customData).length > 0 ? JSON.stringify(customData) : undefined,
      },
    });

    return { success: true, message: 'Successfully registered!' };
  },
});
