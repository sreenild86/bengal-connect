import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { paginateAll } from '../lib/dbHelpers';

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
  description: 'Admin: get stories with server-side pagination and search',
  authenticated: true,
  inputSchema: z.object({
    status: z.string().optional(),
    page: z.number().int().min(1).default(1).optional(),
    pageSize: z.number().int().min(5).max(100).default(25).optional(),
    search: z.string().optional(),
  }),
  outputSchema: z.object({
    stories: z.array(StorySchema),
    total: z.number(),
    page: z.number(),
    pageSize: z.number(),
    totalPages: z.number(),
  }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only.' });

    const filters: Record<string, unknown> = {};
    if (input.status && input.status !== 'All') filters.status = input.status;

    const page = input.page ?? 1;
    const pageSize = input.pageSize ?? 25;
    const search = (input.search ?? '').trim().toLowerCase();

    let allRecords = await paginateAll(({ offset, limit }) =>
      zite.stories.findAll({ filters, limit, offset })
    );

    // Sort newest first
    allRecords.sort((a, b) =>
      new Date(b.submittedAt ?? '').getTime() - new Date(a.submittedAt ?? '').getTime()
    );

    let stories = allRecords.map(r => ({
      id: r.id,
      title: r.title ?? '',
      content: r.content ?? '',
      imageUrls: (() => { try { return JSON.parse(r.imageUrLs ?? '[]'); } catch { return []; } })(),
      authorName: r.authorName ?? '',
      authorEmail: r.authorEmail ?? '',
      category: r.category ?? 'Other',
      status: r.status ?? 'Pending',
      submittedAt: r.submittedAt ?? '',
      adminNote: r.adminNote ?? '',
      anonymous: r.anonymous ?? false,
    }));

    if (search) {
      stories = stories.filter(s =>
        s.title.toLowerCase().includes(search) ||
        s.authorName.toLowerCase().includes(search) ||
        s.authorEmail.toLowerCase().includes(search) ||
        s.category.toLowerCase().includes(search)
      );
    }

    const total = stories.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * pageSize;
    const paged = stories.slice(start, start + pageSize);

    return { stories: paged, total, page: safePage, pageSize, totalPages };
  },
});
