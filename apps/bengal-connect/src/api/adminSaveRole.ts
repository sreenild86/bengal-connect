import { z } from 'zod';
import { createEndpoint, CustomRoles, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({
    id: z.string().optional(),
    name: z.string(),
    description: z.string().optional(),
    color: z.string().optional(),
  }),
  outputSchema: z.object({ success: z.boolean(), id: z.string() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    const record = { roleName: input.name, description: input.description, color: input.color };
    if (input.id) {
      await CustomRoles.update({ id: input.id, record });
      return { success: true, id: input.id };
    }
    const created = await CustomRoles.create({ record });
    return { success: true, id: created.id };
  },
});
