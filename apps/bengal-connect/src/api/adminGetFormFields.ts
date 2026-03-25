import { z } from 'zod';
import { createEndpoint, FormFields } from 'zite-integrations-backend-sdk';

// Core fields — always upserted by fieldKey so they're never missing
const CORE_FIELDS = [
  { fieldLabel: 'Full Name', fieldKey: 'fullName', fieldType: 'Short Text', placeholder: 'Arjun Bandyopadhyay', required: true, isCore: true, active: true, sortOrder: 1 },
  { fieldLabel: 'Email', fieldKey: 'email', fieldType: 'Email', placeholder: 'arjun@example.com', required: true, isCore: true, active: true, sortOrder: 2 },
  { fieldLabel: 'Phone Number', fieldKey: 'phone', fieldType: 'Phone', placeholder: '+91 98765 43210', required: false, isCore: true, active: true, sortOrder: 3 },
  { fieldLabel: 'Date of Birth', fieldKey: 'dateOfBirth', fieldType: 'Date', placeholder: '', required: false, isCore: true, active: true, sortOrder: 4 },
  { fieldLabel: 'Hometown (in Bengal)', fieldKey: 'hometown', fieldType: 'Short Text', placeholder: 'Kolkata, Dhaka, Siliguri...', required: false, isCore: true, active: true, sortOrder: 5 },
  { fieldLabel: 'Neighborhood in Bengaluru', fieldKey: 'neighborhoodInBengaluru', fieldType: 'Short Text', placeholder: 'Indiranagar, Koramangala...', required: false, isCore: true, active: true, sortOrder: 6 },
  { fieldLabel: 'Profession', fieldKey: 'profession', fieldType: 'Short Text', placeholder: 'Software Engineer, Teacher, Doctor...', required: false, isCore: true, active: true, sortOrder: 7 },
  { fieldLabel: 'About Me', fieldKey: 'aboutMe', fieldType: 'Long Text', placeholder: 'Tell us a little about yourself...', required: false, isCore: true, active: true, sortOrder: 8 },
  { fieldLabel: 'Interests', fieldKey: 'interests', fieldType: 'Multi Select', placeholder: '', options: 'Music,Dance,Food & Cooking,Sports,Literature,Art & Culture,Travel,Volunteering', required: false, isCore: true, active: true, sortOrder: 9 },
];

const fieldSchema = z.object({
  id: z.string(),
  fieldLabel: z.string().optional(),
  fieldKey: z.string().optional(),
  fieldType: z.string().optional(),
  placeholder: z.string().optional(),
  options: z.string().optional(),
  required: z.boolean().optional(),
  active: z.boolean().optional(),
  isCore: z.boolean().optional(),
  sortOrder: z.number().optional(),
});

export default createEndpoint({
  description: 'Get all form fields, always ensuring core fields exist via upsert',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({ fields: z.array(fieldSchema) }),
  execute: async ({ context }) => {
    if (context.user.role !== 'Admin') throw new Error('Access denied');

    // Always upsert core fields by fieldKey — this ensures they exist even if
    // the table previously had records added before seeding was implemented.
    await FormFields.bulkCreate({ records: CORE_FIELDS, matchOn: ['fieldKey'] });

    const result = await FormFields.findAll({ limit: 200 });

    return {
      fields: result.records
        .sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99))
        .map(f => ({
          id: f.id,
          fieldLabel: f.fieldLabel,
          fieldKey: f.fieldKey,
          fieldType: f.fieldType,
          placeholder: f.placeholder,
          options: f.options,
          required: f.required,
          active: f.active,
          isCore: f.isCore,
          sortOrder: f.sortOrder,
        })),
    };
  },
});
