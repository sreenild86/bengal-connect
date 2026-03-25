import { z } from 'zod';
import { createEndpoint, HeroSlides, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Admin: create or update a hero slide',
  authenticated: true,
  inputSchema: z.object({
    id: z.string().optional(),
    label: z.string(),
    caption: z.string().optional(),
    imageUrl: z.string(),
    sortOrder: z.number().optional(),
    active: z.boolean(),
  }),
  outputSchema: z.object({ success: z.boolean(), id: z.string() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    const record = {
      label: input.label,
      caption: input.caption,
      imageUrl: input.imageUrl,
      sortOrder: input.sortOrder,
      active: input.active,
    };
    if (input.id) {
      await HeroSlides.update({ id: input.id, record });
      return { success: true, id: input.id };
    }
    const created = await HeroSlides.create({ record });
    return { success: true, id: created.id };
  },
});
