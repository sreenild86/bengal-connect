import { z } from 'zod';
import { createEndpoint, Forms, FormFields, ZiteError } from 'zite-integrations-backend-sdk';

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
    })),
  }),
  execute: async ({ context }) => {
    if (context.user.role !== 'Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });

    // Ensure Member Registration form exists
    let memberForm = await Forms.findOne({ filters: { formType: 'Member Registration' } });
    if (!memberForm) {
      memberForm = await Forms.create({
        record: { formName: 'Member Registration', formType: 'Member Registration', active: true, description: 'Default form for new community member registrations.' },
      });
    }

    // Seed core member fields ONLY if they don't exist yet — never overwrite existing values
    const memberFormId = memberForm.id;
    const existingFields = await FormFields.findAll({ filters: { formId: memberFormId }, limit: 200 });
    const existingKeys = new Set(existingFields.records.map(f => f.fieldKey));
    const missingFields = CORE_MEMBER_FIELDS.filter(f => !existingKeys.has(f.fieldKey));
    if (missingFields.length > 0) {
      await FormFields.bulkCreate({
        records: missingFields.map(f => ({ ...f, formId: memberFormId })),
      });
    }

    const result = await Forms.findAll({ limit: 200 });
    return {
      forms: result.records.map(f => ({
        id: f.id,
        formName: f.formName,
        description: f.description,
        formType: f.formType,
        active: f.active,
        submitLabel: (f as any).submitLabel ?? undefined,
      })),
    };
  },
});
