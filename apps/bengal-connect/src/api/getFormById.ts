import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  description: 'Load a form and its active fields by ID for public rendering',
  inputSchema: z.object({ formId: z.string() }),
  outputSchema: z.object({
    form: z.object({
      id: z.string(),
      formName: z.string(),
      description: z.string().optional(),
      formType: z.string(),
      visibility: z.string(),
      submitLabel: z.string().optional(),
      feeAmount: z.number().optional(),
      paymentQrUrl: z.string().optional(),
      paymentUpiId: z.string().optional(),
      maxSubmissions: z.number().optional(),
      submissionCount: z.number(),
      isFull: z.boolean(),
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
    const form = await zite.forms.findOne({ id: input.formId });
    if (!form) return { form: null, fields: [] };

    const { records } = await zite.formFields.findAll({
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

    let submissionCount = 0;
    if (form.maxSubmissions) {
      const { records: subs } = await zite.formSubmissions.findAll({ filters: { formId: form.id }, limit: 2000 });
      submissionCount = subs.length;
    }
    return {
      form: {
        id: form.id,
        formName: form.formName ?? '',
        description: form.description ?? undefined,
        formType: form.formType ?? 'Custom',
        visibility: form.visibility ?? 'Public',
        submitLabel: form.submitLabel ?? undefined,
        feeAmount: form.feeAmount ?? undefined,
        paymentQrUrl: form.paymentQrUrl ?? undefined,
        paymentUpiId: form.paymentUpiId ?? undefined,
        maxSubmissions: form.maxSubmissions ?? undefined,
        submissionCount,
        isFull: !!form.maxSubmissions && submissionCount >= form.maxSubmissions,
      },
      fields,
    };
  },
});
