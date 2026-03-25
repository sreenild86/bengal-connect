import { z } from 'zod';
import { createEndpoint, Forms, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Create or update a form definition',
  authenticated: true,
  inputSchema: z.object({
    id: z.string().optional(),
    formName: z.string(),
    description: z.string().optional(),
    formType: z.enum(['Member Registration', 'Event Registration', 'Custom']),
    active: z.boolean().optional(),
    submitLabel: z.string().optional(),
    visibility: z.enum(['Public', 'Members Only', 'Draft']).optional(),
  }),
  outputSchema: z.object({ success: z.boolean(), id: z.string() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    const record: any = {
      formName: input.formName,
      description: input.description ?? '',
      formType: input.formType,
      active: input.active ?? true,
      submitLabel: input.submitLabel ?? '',
      visibility: input.visibility ?? 'Public',
    };
    if (input.id) {
      await Forms.update({ id: input.id, record });
      return { success: true, id: input.id };
    }
    const created = await Forms.create({ record });
    return { success: true, id: created.id };
  },
});
