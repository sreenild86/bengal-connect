import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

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
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Admin access required.' });
    }
    if (input.id) {
      await zite.sports.update({ id: input.id, record: { sportName: input.sportName, emoji: input.emoji ?? '🏅', active: input.active ?? true, sortOrder: input.sortOrder ?? 0 } });
      return { success: true, id: input.id };
    }
    const r = await zite.sports.create({ record: { sportName: input.sportName, emoji: input.emoji ?? '🏅', active: input.active ?? true, sortOrder: input.sortOrder ?? 0 } });
    return { success: true, id: r.id };
  },
});
