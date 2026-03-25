import { z } from 'zod';
import { createEndpoint, HeroSlides, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Admin: get all hero slides',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    slides: z.array(z.object({
      id: z.string(),
      label: z.string().optional(),
      caption: z.string().optional(),
      imageUrl: z.string().optional(),
      sortOrder: z.number().optional(),
      active: z.boolean().optional(),
    })),
  }),
  execute: async ({ context }) => {
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    const { records } = await HeroSlides.findAll({});
    const sorted = [...records].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    return { slides: sorted };
  },
});
