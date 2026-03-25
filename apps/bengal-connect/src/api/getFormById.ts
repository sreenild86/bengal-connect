import { z } from 'zod';
import { createEndpoint, Forms, FormFields } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Load a form and its active fields by ID for public rendering',
  authenticated: true,
  inputSchema: z.object({ formId: z.string() }),
  outputSchema: z.object({
    form: z.object({
      id: z.string(),
      formName: z.string(),
      description: z.string().optional(),
      formType: z.string(),
      visibility: z.string(),
      submitLabel: z.string().optional(),
    }).nullable(),
    fields: z.array(z.object({
      id: z.string(),
      fieldLabel: z.string(),
      fieldKey: z.string(),
      fieldType: z.string(),
      placeholder: z.string().optional(),
      options: z.string().optional(),
      required: z.boolean(),
      isCore: z.boolean(),
      sortOrder: z.number(),
      condition: z.string().optional(),
    })),
  }),
  execute: async ({ input }) => {
    const form = await Forms.findOne({ id: input.formId });
    if (!form) return { form: null, fields: [] };

    const { records } = await FormFields.findAll({
      filters: { formId: input.formId, active: true },
      limit: 200,
    });

    const fields = records
      .sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99))
      .map(f => ({
        id: f.id,
        fieldLabel: f.fieldLabel ?? '',
        fieldKey: f.fieldKey ?? '',
        fieldType: f.fieldType ?? 'Short Text',
        placeholder: f.placeholder ?? undefined,
        options: f.options ?? undefined,
        required: f.required ?? false,
        isCore: f.isCore ?? false,
        sortOrder: f.sortOrder ?? 99,
        // Normalize null → undefined so Zod's z.string().optional() accepts it
        condition: f.condition ?? undefined,
      }));

    return {
      form: {
        id: form.id,
        formName: form.formName ?? '',
        description: form.description ?? undefined,
        formType: form.formType ?? 'Custom',
        visibility: form.visibility ?? 'Public',
        submitLabel: form.submitLabel ?? undefined,
      },
      fields,
    };
  },
});
