import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  description: 'Create or update a registration form field',
  authenticated: true,
  inputSchema: z.object({
    id: z.string().optional(),
    formId: z.string(),
    fieldLabel: z.string(),
    fieldKey: z.string(),
    fieldType: z.string(),
    placeholder: z.string().optional(),
    options: z.string().optional(),
    required: z.boolean().optional(),
    active: z.boolean().optional(),
    isCore: z.boolean().optional(),
    sortOrder: z.number().optional(),
    condition: z.string().optional(),
    showForSports: z.string().optional(),
    showForMode: z.string().optional(),
  }),
  outputSchema: z.object({ success: z.boolean(), id: z.string() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    const record = {
      formId: input.formId,
      fieldLabel: input.fieldLabel,
      fieldKey: input.fieldKey,
      fieldType: input.fieldType,
      placeholder: input.placeholder ?? '',
      options: input.options ?? '',
      required: input.required ?? false,
      active: input.active ?? true,
      isCore: input.isCore ?? false,
      sortOrder: input.sortOrder ?? 99,
      condition: input.condition ?? '',
      showForSports: input.showForSports ?? '',
      showForMode: input.showForMode || 'Both',
    };
    if (input.id) {
      await zite.formFields.update({ id: input.id, record });
      return { success: true, id: input.id };
    }
    const created = await zite.formFields.create({ record });
    return { success: true, id: created.id };
  },
});
