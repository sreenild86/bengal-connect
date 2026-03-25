import { z } from 'zod';
import { createEndpoint, HeroSlides, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Admin: delete a hero slide',
  authenticated: true,
  inputSchema: z.object({ id: z.string() }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    await HeroSlides.delete({ id: input.id });
    return { success: true };
  },
});
