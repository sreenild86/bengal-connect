import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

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
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    const record = { roleName: input.name, description: input.description, color: input.color };
    if (input.id) {
      await zite.customRoles.update({ id: input.id, record });
      return { success: true, id: input.id };
    }
    const created = await zite.customRoles.create({ record });
    return { success: true, id: created.id };
  },
});
