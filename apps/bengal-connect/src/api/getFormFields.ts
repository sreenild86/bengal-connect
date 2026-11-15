import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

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
  condition: z.any(),
  showForSports: z.string().optional(),
  showForMode: z.string().optional(),
});

export default createEndpoint({
  description: 'Get active form fields for a specific form by ID or formType',
  
  inputSchema: z.object({
    formId: z.string().optional(),
    formType: z.string().optional(),
  }),
  outputSchema: z.object({
    formId: z.string().optional(),
    submitLabel: z.string().optional(),
    paymentQrUrl: z.string().optional(),
    paymentUpiId: z.string().optional(),
    visibility: z.enum(['Public', 'Members Only', 'Draft']).optional(),
    fields: z.array(fieldSchema),
  }),
  execute: async ({ input }) => {
    let resolvedFormId = input.formId;
    let submitLabel: string | undefined;
    let paymentQrUrl: string | undefined;
    let paymentUpiId: string | undefined;
    let visibility: 'Public' | 'Members Only' | 'Draft' = 'Public';

    if (!resolvedFormId && input.formType) {
      const form = await zite.forms.findOne({ filters: { formType: input.formType } });
      if (!form) return { fields: [] as z.infer<typeof fieldSchema>[], visibility: 'Draft' as const };
      resolvedFormId = form.id;
      submitLabel = (form as any).submitLabel ?? undefined;
      paymentQrUrl = form.paymentQrUrl || undefined;
      paymentUpiId = form.paymentUpiId || undefined;
      visibility = ((form as any).visibility ?? 'Public') as 'Public' | 'Members Only' | 'Draft';
    } else if (resolvedFormId) {
      const form = await zite.forms.findOne({ id: resolvedFormId });
      submitLabel = form ? ((form as any).submitLabel ?? undefined) : undefined;
      paymentQrUrl = form?.paymentQrUrl || undefined;
      paymentUpiId = form?.paymentUpiId || undefined;
      visibility = form ? (((form as any).visibility ?? 'Public') as 'Public' | 'Members Only' | 'Draft') : 'Draft';
    }

    if (!resolvedFormId) return { fields: [] as z.infer<typeof fieldSchema>[], visibility: 'Draft' as const };

    const result = await zite.formFields.findAll({ filters: { formId: resolvedFormId, active: true }, limit: 200 });
    return {
      formId: resolvedFormId,
      submitLabel,
      paymentQrUrl,
      paymentUpiId,
      visibility,
      fields: result.records
        .sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99))
        .map(f => ({
          id: f.id,
          fieldLabel: f.fieldLabel ?? undefined,
          fieldKey: f.fieldKey ?? undefined,
          fieldType: f.fieldType ?? undefined,
          placeholder: f.placeholder ?? undefined,
          options: f.options ?? undefined,
          required: f.required ?? undefined,
          isCore: f.isCore ?? undefined,
          sortOrder: f.sortOrder ?? undefined,
          condition: (f as any).condition ?? undefined,
          showForSports: f.showForSports ?? '',
          showForMode: f.showForMode ?? 'Both',
        })),
    };
  },
});
