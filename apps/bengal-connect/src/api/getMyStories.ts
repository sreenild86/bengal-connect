import { z } from 'zod';
import { createEndpoint, Stories } from 'zite-integrations-backend-sdk';

const StorySchema = z.object({
  id: z.string(),
  title: z.string(),
  content: z.string(),
  imageUrls: z.array(z.string()),
  category: z.string(),
  status: z.string(),
  submittedAt: z.string(),
  adminNote: z.string(),
  anonymous: z.boolean(),
});

export default createEndpoint({
  description: 'Get all stories submitted by the current user',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({ stories: z.array(StorySchema) }),
  execute: async ({ context }) => {
    const result = await Stories.findAll({
      filters: { authorUserId: context.user.id },
      limit: 100,
    });

    const stories = result.records.map(r => ({
      id: r.id,
      title: r.title ?? '',
      content: r.content ?? '',
      imageUrls: (() => { try { return JSON.parse(r.imageUrLs ?? '[]'); } catch { return []; } })(),
      category: r.category ?? 'Other',
      status: r.status ?? 'Pending',
      submittedAt: r.submittedAt ?? '',
      adminNote: r.adminNote ?? '',
      anonymous: r.anonymous ?? false,
    }));

    return { stories };
  },
});
