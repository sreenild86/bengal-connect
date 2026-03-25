import { z } from 'zod';
import { createEndpoint, Stories } from 'zite-integrations-backend-sdk';

const StorySchema = z.object({
  id: z.string(),
  title: z.string(),
  content: z.string(),
  imageUrls: z.array(z.string()),
  authorName: z.string(),
  category: z.string(),
  submittedAt: z.string(),
});

export default createEndpoint({
  description: 'Get all published community stories for the public feed',
  authenticated: true,
  inputSchema: z.object({
    category: z.string().optional(),
    offset: z.number().int().min(0).optional(),
    limit: z.number().int().min(1).max(100).optional(),
  }),
  outputSchema: z.object({ stories: z.array(StorySchema), hasMore: z.boolean() }),
  execute: async ({ input }) => {
    const filters: Record<string, unknown> = { status: 'Published' };
    if (input.category && input.category !== 'All') filters.category = input.category;

    const result = await Stories.findAll({
      filters,
      offset: input.offset ?? 0,
      limit: input.limit ?? 20,
    });

    const stories = result.records.map(r => ({
      id: r.id,
      title: r.title ?? '',
      content: r.content ?? '',
      imageUrls: (() => { try { return JSON.parse(r.imageUrLs ?? '[]'); } catch { return []; } })(),
      // If the user chose to post anonymously, hide their real name publicly
      authorName: r.anonymous ? 'Anonymous' : (r.authorName ?? 'Community Member'),
      category: r.category ?? 'Other',
      submittedAt: r.submittedAt ?? '',
    }));

    return { stories, hasMore: result.hasMore };
  },
});
