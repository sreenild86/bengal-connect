import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

const CORE_MEMBER_FIELDS = [
  { fieldLabel: 'Full Name', fieldKey: 'fullName', fieldType: 'Short Text', placeholder: 'Arjun Bandyopadhyay', required: true, isCore: true, active: true, sortOrder: 1 },
  { fieldLabel: 'Email', fieldKey: 'email', fieldType: 'Email', placeholder: 'arjun@example.com', required: true, isCore: true, active: true, sortOrder: 2 },
  { fieldLabel: 'Phone Number', fieldKey: 'phone', fieldType: 'Phone', placeholder: '+91 98765 43210', required: true, isCore: true, active: true, sortOrder: 3 },
  { fieldLabel: 'Date of Birth', fieldKey: 'dateOfBirth', fieldType: 'Date', placeholder: '', required: false, isCore: true, active: true, sortOrder: 4 },
  { fieldLabel: 'Hometown (in Bengal)', fieldKey: 'hometown', fieldType: 'Short Text', placeholder: 'Kolkata, Dhaka, Siliguri...', required: true, isCore: true, active: true, sortOrder: 5 },
  { fieldLabel: 'Neighborhood in Bengaluru', fieldKey: 'neighborhoodInBengaluru', fieldType: 'Short Text', placeholder: 'Indiranagar, Koramangala...', required: false, isCore: true, active: true, sortOrder: 6 },
  { fieldLabel: 'Profession', fieldKey: 'profession', fieldType: 'Short Text', placeholder: 'Software Engineer, Teacher, Doctor...', required: false, isCore: true, active: true, sortOrder: 7 },
  { fieldLabel: 'About Me', fieldKey: 'aboutMe', fieldType: 'Long Text', placeholder: 'Tell us a little about yourself...', required: false, isCore: true, active: true, sortOrder: 8 },
  { fieldLabel: 'Interests', fieldKey: 'interests', fieldType: 'Multi Select', placeholder: '', options: 'Music,Dance,Food & Cooking,Sports,Literature,Art & Culture,Travel,Volunteering', required: false, isCore: true, active: true, sortOrder: 9 },
];

export default createEndpoint({
  description: 'Get all forms, seeding the default Member Registration form if absent',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    forms: z.array(z.object({
      id: z.string(),
      formName: z.string().optional(),
      description: z.string().optional(),
      formType: z.string().optional(),
      active: z.boolean().optional(),
      submitLabel: z.string().optional(),
      visibility: z.string().optional(),
      linkedEventId: z.string().optional(),
      maxSubmissions: z.number().optional(),
      feeAmount: z.number().optional(),
      paymentQrUrl: z.string().optional(),
      paymentUpiId: z.string().optional(),
    })),
  }),
  execute: async ({ context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });

    let memberForm = await zite.forms.findOne({ filters: { formType: 'Member Registration' } });
    if (!memberForm) {
      memberForm = await zite.forms.create({
        record: { formName: 'Member Registration', formType: 'Member Registration', active: true, description: 'Default form for new community member registrations.' },
      });
    }

    const memberFormId = memberForm.id;
    const existingFields = await zite.formFields.findAll({ filters: { formId: memberFormId }, limit: 200 });
    const existingKeys = new Set(existingFields.records.map(f => f.fieldKey));
    const missingFields = CORE_MEMBER_FIELDS.filter(f => !existingKeys.has(f.fieldKey));
    if (missingFields.length > 0) {
      await zite.formFields.bulkCreate({ records: missingFields.map(f => ({ ...f, formId: memberFormId })) });
    }

    const result = await zite.forms.findAll({ limit: 200 });
    return {
      forms: result.records.map(f => ({
        id: f.id,
        formName: f.formName,
        description: f.description,
        formType: f.formType,
        active: f.active,
        submitLabel: (f as any).submitLabel ?? undefined,
        visibility: (f as any).visibility ?? 'Public',
        linkedEventId: Array.isArray(f.linkedEvent) ? f.linkedEvent[0] : (f.linkedEvent ?? undefined),
        maxSubmissions: f.maxSubmissions ?? undefined,
        feeAmount: f.feeAmount ?? undefined,
        paymentQrUrl: f.paymentQrUrl ?? undefined,
        paymentUpiId: f.paymentUpiId ?? undefined,
      })),
    };
  },
});
