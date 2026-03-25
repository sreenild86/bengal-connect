import { z } from 'zod';
import { createEndpoint, Sports, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({
    id: z.string().optional(),
    sportName: z.string(),
    emoji: z.string().optional(),
    active: z.boolean().optional(),
    sortOrder: z.number().optional(),
  }),
  outputSchema: z.object({ success: z.boolean(), id: z.string() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Admin access required.' });
    }
    if (input.id) {
      await Sports.update({ id: input.id, record: { sportName: input.sportName, emoji: input.emoji ?? '🏅', active: input.active ?? true, sortOrder: input.sortOrder ?? 0 } });
      return { success: true, id: input.id };
    }
    const r = await Sports.create({ record: { sportName: input.sportName, emoji: input.emoji ?? '🏅', active: input.active ?? true, sortOrder: input.sortOrder ?? 0 } });
    return { success: true, id: r.id };
  },
});
