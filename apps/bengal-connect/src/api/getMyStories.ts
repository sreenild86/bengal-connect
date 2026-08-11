import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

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
    await enrichCurrentUser(context);
    const result = await zite.stories.findAll({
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
