import { z } from 'zod';
import { createEndpoint, Stories, ZiteError } from 'zite-integrations-backend-sdk';

const StorySchema = z.object({
  id: z.string(),
  title: z.string(),
  content: z.string(),
  imageUrls: z.array(z.string()),
  authorName: z.string(),
  authorEmail: z.string(),
  category: z.string(),
  status: z.string(),
  submittedAt: z.string(),
  adminNote: z.string(),
  anonymous: z.boolean(),
});

export default createEndpoint({
  description: 'Admin: get all stories with optional status filter',
  authenticated: true,
  inputSchema: z.object({ status: z.string().optional() }),
  outputSchema: z.object({ stories: z.array(StorySchema) }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only.' });

    const filters: Record<string, unknown> = {};
    if (input.status && input.status !== 'All') filters.status = input.status;

    const result = await Stories.findAll({ filters, limit: 500 });

    const stories = result.records.map(r => ({
      id: r.id,
      title: r.title ?? '',
      content: r.content ?? '',
      imageUrls: (() => { try { return JSON.parse(r.imageUrLs ?? '[]'); } catch { return []; } })(),
      // Admin always sees the real author name
      authorName: r.authorName ?? '',
      authorEmail: r.authorEmail ?? '',
      category: r.category ?? 'Other',
      status: r.status ?? 'Pending',
      submittedAt: r.submittedAt ?? '',
      adminNote: r.adminNote ?? '',
      anonymous: r.anonymous ?? false,
    }));

    return { stories };
  },
});
