import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({
    id: z.string().optional(),
    pageId: z.string(),
    fieldLabel: z.string(),
    fieldKey: z.string(),
    fieldType: z.string(),
    placeholder: z.string().optional(),
    options: z.array(z.string()),
    required: z.boolean(),
    sortOrder: z.number().optional(),
  }),
  outputSchema: z.object({ success: z.boolean(), id: z.string() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    const record = {
      fieldLabel: input.fieldLabel,
      pageId: input.pageId,
      fieldKey: input.fieldKey,
      fieldType: input.fieldType,
      placeholder: input.placeholder,
      options: JSON.stringify(input.options),
      required: input.required,
      sortOrder: input.sortOrder,
    };
    if (input.id) {
      await zite.pageFields.update({ id: input.id, record });
      return { success: true, id: input.id };
    }
    const created = await zite.pageFields.create({ record });
    return { success: true, id: created.id };
  },
});
