import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { paginateAll } from '../lib/dbHelpers';

export default createEndpoint({
  description: 'Super Admin: get paginated activities with server-side search and role filter',
  authenticated: true,
  inputSchema: z.object({
    page: z.number().int().min(1).default(1),
    pageSize: z.number().int().min(5).max(50).default(10),
    search: z.string().optional(),
    roleFilter: z.enum(['admin', 'volunteer']),
  }),
  outputSchema: z.object({
    activities: z.array(z.object({
      id: z.string(),
      action: z.string(),
      actorName: z.string(),
      actorEmail: z.string(),
      actorRole: z.string(),
      actorPhone: z.string().optional(),
      targetType: z.string(),
      targetName: z.string(),
      details: z.string(),
      performedAt: z.string(),
    })),
    total: z.number(),
    page: z.number(),
    pageSize: z.number(),
    totalPages: z.number(),
  }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Super Admins only' });
    }

    // Paginate through all activities and members
    const [allActivities, allMembers] = await Promise.all([
      paginateAll(({ offset, limit }) => zite.adminActivityLog.findAll({ limit, offset })),
      paginateAll(({ offset, limit }) => zite.members.findAll({ fields: ['email', 'phone'], limit, offset })),
    ]);

    const phoneByEmail: Record<string, string> = {};
    for (const m of allMembers) {
      if (m.email && m.phone) phoneByEmail[m.email.toLowerCase()] = m.phone;
    }

    allActivities.sort((a: any, b: any) => new Date(b.performedAt ?? '').getTime() - new Date(a.performedAt ?? '').getTime());

    let filtered = allActivities.filter((a: any) => {
      const r = String(a.actorRole ?? '').toLowerCase();
      if (input.roleFilter === 'admin') return r === 'admin' || r === 'super admin';
      return r.includes('volunteer') || r === 'member';
    });

    const isTrusted = true; // Super Admin always trusted
    const maskEmail = (e: string) => isTrusted ? e : (e ? e.replace(/(.{2}).*(@.*)/, '$1•••$2') : '');
    const maskPhone = (p: string) => isTrusted ? p : (p ? p.replace(/.(?=.{4})/g, '•') : '');

    let mapped = filtered.map((a: any) => ({
      id: a.id,
      action: a.action ?? '',
      actorName: a.actorName ?? '',
      actorEmail: maskEmail(a.actorEmail ?? ''),
      actorRole: a.actorRole ?? '',
      actorPhone: maskPhone(phoneByEmail[(a.actorEmail ?? '').toLowerCase()] ?? ''),
      targetType: a.targetType ?? '',
      targetName: a.targetName ?? '',
      details: a.details ?? '',
      performedAt: a.performedAt ?? '',
    }));

    if (input.search?.trim()) {
      const q = input.search.trim().toLowerCase();
      mapped = mapped.filter(a =>
        a.actorName.toLowerCase().includes(q) ||
        a.action.toLowerCase().includes(q) ||
        a.details.toLowerCase().includes(q) ||
        a.targetName.toLowerCase().includes(q) ||
        a.actorEmail.toLowerCase().includes(q)
      );
    }

    const total = mapped.length;
    const totalPages = Math.max(1, Math.ceil(total / input.pageSize));
    const page = Math.min(input.page, totalPages);
    const start = (page - 1) * input.pageSize;
    const paged = mapped.slice(start, start + input.pageSize);

    return { activities: paged, total, page, pageSize: input.pageSize, totalPages };
  },
});
