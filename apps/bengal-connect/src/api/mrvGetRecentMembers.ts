import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { subMonths } from 'date-fns';

export default createEndpoint({
  description: 'Returns last 1 month approved members for MRV role holders, with server-side pagination and search',
  authenticated: true,
  inputSchema: z.object({
    page: z.number().min(1).default(1),
    pageSize: z.number().min(1).max(100).default(20),
    search: z.string().optional(),
  }),
  outputSchema: z.object({
    members: z.array(z.object({
      id: z.string(),
      fullName: z.string(),
      phone: z.string(),
      joinedAs: z.string(),
      registeredAt: z.string(),
    })),
    total: z.number(),
    page: z.number(),
    pageSize: z.number(),
    totalPages: z.number(),
  }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);

    const isAdmin = context.user.role === 'Admin' || context.user.role === 'Super Admin';
    const member = await zite.members.findOne({ filters: { email: context.user.email } });
    const roles = (member?.customRole ?? '').split(',').map(s => s.trim().toLowerCase());
    const isMRV = roles.some(r => r.includes('mrv'));
    if (!isAdmin && !isMRV) {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Access denied. MRV role required.' });
    }

    const oneMonthAgo = subMonths(new Date(), 1).toISOString();

    // Get approved members
    const { records } = await zite.members.findAll({
      filters: { status: 'Approved' },
      limit: 2000,
    });

    // Filter to last 1 month and extract fields
    let recentMembers = records
      .filter(m => {
        const regAt = m.registeredAt;
        if (!regAt) return false;
        return regAt >= oneMonthAgo;
      })
      .map(m => {
        let joinedAs = '';
        try {
          const parsed = JSON.parse(m.customResponses ?? '{}');
          joinedAs = parsed['joinedAs'] ?? '';
        } catch {}
        return {
          id: m.id,
          fullName: m.fullName ?? '',
          phone: m.phone ?? '',
          joinedAs,
          registeredAt: m.registeredAt ?? '',
        };
      })
      .sort((a, b) => b.registeredAt.localeCompare(a.registeredAt));

    // Server-side search
    const q = (input.search ?? '').trim().toLowerCase();
    if (q) {
      recentMembers = recentMembers.filter(m =>
        m.fullName.toLowerCase().includes(q) ||
        m.phone.includes(q) ||
        m.joinedAs.toLowerCase().includes(q)
      );
    }

    const total = recentMembers.length;
    const pageSize = input.pageSize;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(input.page, totalPages);
    const start = (page - 1) * pageSize;
    const paginated = recentMembers.slice(start, start + pageSize);

    return { members: paginated, total, page, pageSize, totalPages };
  },
});
