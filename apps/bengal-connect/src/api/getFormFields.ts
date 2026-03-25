import { z } from 'zod';
import { createEndpoint, FormFields, Forms } from 'zite-integrations-backend-sdk';

const fieldSchema = z.object({
  id: z.string(),
  fieldLabel: z.string().optional(),
  fieldKey: z.string().optional(),
  fieldType: z.string().optional(),
  placeholder: z.string().optional(),
  options: z.string().optional(),
  required: z.boolean().optional(),
  isCore: z.boolean().optional(),
  sortOrder: z.number().optional(),
});

export default createEndpoint({
  description: 'Get active form fields for a specific form by ID or formType',
  inputSchema: z.object({
    formId: z.string().optional(),
    formType: z.string().optional(),
  }),
  outputSchema: z.object({
    formId: z.string().optional(),
    fields: z.array(fieldSchema),
  }),
  execute: async ({ input }) => {
    let resolvedFormId = input.formId;

    // Look up by type if no direct ID given
    if (!resolvedFormId && input.formType) {
      const form = await Forms.findOne({ filters: { formType: input.formType } });
      if (!form) return { fields: [] };
      resolvedFormId = form.id;
    }

    if (!resolvedFormId) return { fields: [] };

    const result = await FormFields.findAll({ filters: { formId: resolvedFormId, active: true }, limit: 200 });
    return {
      formId: resolvedFormId,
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
