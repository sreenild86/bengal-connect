import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { paginateAll } from '../lib/dbHelpers';

export default createEndpoint({
  description: 'Admin: get events with server-side pagination and search',
  authenticated: true,
  inputSchema: z.object({
    page: z.number().int().min(1).default(1).optional(),
    pageSize: z.number().int().min(5).max(100).default(25).optional(),
    search: z.string().optional(),
  }),
  outputSchema: z.object({
    events: z.array(z.object({
      id: z.string(), eventTitle: z.string().optional(), description: z.string().optional(),
      location: z.string().optional(), eventDate: z.string().optional(), status: z.string().optional(),
      coverImageUrl: z.string().optional(), maxAttendees: z.number().optional(), createdAt: z.string().optional(),
      registrationFormId: z.string().optional(), visibility: z.string().optional(), allowedRoles: z.string().optional(),
      soldOut: z.boolean().optional(),
      eventMode: z.string().optional(),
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

    let allRecords = await paginateAll(({ offset, limit }) =>
      zite.events.findAll({ limit, offset })
    );

    // Sort newest first
    allRecords.sort((a, b) =>
      new Date(b.createdAt ?? '').getTime() - new Date(a.createdAt ?? '').getTime()
    );

    // Search filter
    if (search) {
      allRecords = allRecords.filter(e =>
        (e.eventTitle ?? '').toLowerCase().includes(search) ||
        (e.location ?? '').toLowerCase().includes(search) ||
        (e.status ?? '').toLowerCase().includes(search)
      );
    }

    const total = allRecords.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * pageSize;
    const paged = allRecords.slice(start, start + pageSize);

    return {
      events: paged.map(e => ({ ...e, visibility: (e as any).visibility ?? 'Public' })),
      total,
      page: safePage,
      pageSize,
      totalPages,
    };
  },
});
