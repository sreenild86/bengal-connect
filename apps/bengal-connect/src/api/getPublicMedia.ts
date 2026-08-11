import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  description: 'Get published media (paginated)',
  
  inputSchema: z.object({
    offset: z.number().int().min(0).optional(),
    limit: z.number().int().min(1).max(100).optional(),
  }),
  outputSchema: z.object({
    media: z.array(z.object({
      id: z.string(),
      title: z.string().optional(),
      caption: z.string().optional(),
      mediaType: z.string().optional(),
      mediaUrl: z.string().optional(),
      uploadedAt: z.string().optional(),
    })),
    hasMore: z.boolean(),
  }),
  execute: async ({ input }) => {
    const { records, hasMore } = await zite.media.findAll({
      filters: { status: 'Published' },
      offset: input.offset ?? 0,
      limit: input.limit ?? 100,
    });
    return { media: records, hasMore };
  },
});
