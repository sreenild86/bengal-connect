import { z } from 'zod';
import { createEndpoint, PageFields, ZiteError } from 'zite-integrations-backend-sdk';

const fieldShape = z.object({
  id: z.string(),
  fieldLabel: z.string(),
  fieldKey: z.string(),
  fieldType: z.string(),
  placeholder: z.string().optional(),
  options: z.array(z.string()),
  required: z.boolean(),
  sortOrder: z.number().optional(),
});

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({ pageId: z.string() }),
  outputSchema: z.object({ fields: z.array(fieldShape) }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    const result = await PageFields.findAll({ filters: { pageId: input.pageId }, limit: 100 });
    const fields = result.records
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
      .map(f => ({
        id: f.id,
        fieldLabel: f.fieldLabel ?? '',
        fieldKey: f.fieldKey ?? '',
        fieldType: f.fieldType ?? 'short_text',
        placeholder: f.placeholder,
        options: (() => { try { return JSON.parse(f.options ?? '[]') as string[]; } catch { return []; } })(),
        required: f.required ?? false,
        sortOrder: f.sortOrder,
      }));
    return { fields };
  },
});
