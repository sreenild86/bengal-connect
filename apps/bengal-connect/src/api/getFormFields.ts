import { z } from 'zod';
import { createEndpoint, FormFields } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Get active form fields for the public registration form',
  inputSchema: z.object({}),
  outputSchema: z.object({
    fields: z.array(z.object({
      id: z.string(),
      fieldLabel: z.string().optional(),
      fieldKey: z.string().optional(),
      fieldType: z.string().optional(),
      placeholder: z.string().optional(),
      options: z.string().optional(),
      required: z.boolean().optional(),
      isCore: z.boolean().optional(),
      sortOrder: z.number().optional(),
    })),
  }),
  execute: async () => {
    const result = await FormFields.findAll({ filters: { active: true }, limit: 200 });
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
          isCore: f.isCore,
          sortOrder: f.sortOrder,
        })),
    };
  },
});
