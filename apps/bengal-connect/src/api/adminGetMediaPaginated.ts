import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { paginateAll } from '../lib/dbHelpers';

export default createEndpoint({
  description: 'Admin: get media items with server-side pagination and search',
  authenticated: true,
  inputSchema: z.object({
    page: z.number().int().min(1).default(1).optional(),
    pageSize: z.number().int().min(5).max(100).default(25).optional(),
    search: z.string().optional(),
    folderId: z.string().optional(),
  }),
  outputSchema: z.object({
    media: z.array(z.object({
      id: z.string(), title: z.string().optional(), caption: z.string().optional(),
      mediaType: z.string().optional(), mediaUrl: z.string().optional(),
      status: z.string().optional(), uploadedAt: z.string().optional(),
      folderId: z.string().optional(),
    })),
    total: z.number(),
    page: z.number(),
    pageSize: z.number(),
    totalPages: z.number(),
  }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });

    const page = input.page ?? 1;
    const pageSize = input.pageSize ?? 25;
    const search = (input.search ?? '').trim().toLowerCase();

    const filters: Record<string, unknown> = {};
    if (input.folderId) filters.folderId = input.folderId;

    let allRecords = await paginateAll(({ offset, limit }) =>
      zite.media.findAll({ filters, limit, offset })
    );

    allRecords.sort((a, b) =>
      new Date(b.uploadedAt ?? '').getTime() - new Date(a.uploadedAt ?? '').getTime()
    );

    if (search) {
      allRecords = allRecords.filter(m =>
        (m.title ?? '').toLowerCase().includes(search) ||
        (m.mediaType ?? '').toLowerCase().includes(search) ||
        (m.status ?? '').toLowerCase().includes(search)
      );
    }

    const total = allRecords.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * pageSize;
    const paged = allRecords.slice(start, start + pageSize);

    return { media: paged, total, page: safePage, pageSize, totalPages };
  },
});
