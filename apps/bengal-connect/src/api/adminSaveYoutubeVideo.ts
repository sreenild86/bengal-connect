import { z } from 'zod';
import { createEndpoint, YouTubeVideos } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Admin: create or update a YouTube video entry',
  authenticated: true,
  inputSchema: z.object({
    id: z.string().optional(),
    title: z.string(),
    youTubeUrl: z.string(),
    description: z.string().optional(),
    sortOrder: z.number().optional(),
    active: z.boolean().optional(),
  }),
  outputSchema: z.object({ success: z.boolean(), id: z.string() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin') throw new Error('Admins only');
    if (input.id) {
      await YouTubeVideos.update({
        id: input.id,
        record: {
          title: input.title,
          youTubeUrl: input.youTubeUrl,
          description: input.description,
          sortOrder: input.sortOrder,
          active: input.active ?? true,
        },
      });
      return { success: true, id: input.id };
    } else {
      const created = await YouTubeVideos.create({
        record: {
          title: input.title,
          youTubeUrl: input.youTubeUrl,
          description: input.description,
          sortOrder: input.sortOrder ?? 10,
          active: input.active ?? true,
        },
      });
      return { success: true, id: created.id };
    }
  },
});
