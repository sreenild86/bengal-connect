import { z } from 'zod';
import { createEndpoint, FormFields, ZiteError } from 'zite-integrations-backend-sdk';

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
  formId: z.string().optional(),
  condition: z.string().optional(),
});

export default createEndpoint({
  description: 'Get all form fields for a specific form',
  authenticated: true,
  inputSchema: z.object({ formId: z.string() }),
  outputSchema: z.object({ fields: z.array(fieldSchema) }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    const result = await FormFields.findAll({ filters: { formId: input.formId }, limit: 200 });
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
          formId: f.formId,
          condition: f.condition,
        })),
    };
  },
});
