import { z } from 'zod';
import { createEndpoint, FormFields } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Create or update a registration form field',
  authenticated: true,
  inputSchema: z.object({
    id: z.string().optional(),
    fieldLabel: z.string(),
    fieldKey: z.string(),
    fieldType: z.string(),
    placeholder: z.string().optional(),
    options: z.string().optional(),
    required: z.boolean().optional(),
    active: z.boolean().optional(),
    isCore: z.boolean().optional(),
    sortOrder: z.number().optional(),
  }),
  outputSchema: z.object({ success: z.boolean(), id: z.string() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin') throw new Error('Access denied');

    const record = {
      fieldLabel: input.fieldLabel,
      fieldKey: input.fieldKey,
      fieldType: input.fieldType,
      placeholder: input.placeholder ?? '',
      options: input.options ?? '',
      required: input.required ?? false,
      active: input.active ?? true,
      isCore: input.isCore ?? false,
      sortOrder: input.sortOrder ?? 99,
    };

    if (input.id) {
      await FormFields.update({ id: input.id, record });
      return { success: true, id: input.id };
    } else {
      const created = await FormFields.create({ record });
      return { success: true, id: created.id };
    }
  },
});
