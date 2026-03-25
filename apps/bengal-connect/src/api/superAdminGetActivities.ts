import { z } from 'zod';
import { createEndpoint, AdminActivityLog, Members, ZiteError } from 'zite-integrations-backend-sdk';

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
    if (context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Super Admins only' });
    }

    // Fetch all activities + members for phone lookup
    const allActivities: any[] = [];
    let offset = 0;
    let hasMore = true;
    while (hasMore) {
      const batch = await AdminActivityLog.findAll({ limit: 2000, offset });
      allActivities.push(...batch.records);
      hasMore = batch.hasMore;
      offset += batch.records.length;
    }

    const membersRes = await Members.findAll({ fields: ['email', 'phone'], limit: 2000 });
    const phoneByEmail: Record<string, string> = {};
    for (const m of membersRes.records) {
      if (m.email && m.phone) phoneByEmail[m.email.toLowerCase()] = m.phone;
    }

    // Sort by date descending
    allActivities.sort((a, b) => new Date(b.performedAt ?? '').getTime() - new Date(a.performedAt ?? '').getTime());

    // Filter by role
    let filtered = allActivities.filter(a => {
      const r = String(a.actorRole ?? '').toLowerCase();
      if (input.roleFilter === 'admin') return r === 'admin' || r === 'super admin';
      return r.includes('volunteer') || r === 'member';
    });

    const isSuperAdmin = context.user.role === 'Super Admin';
    let isTrusted = isSuperAdmin;
    if (!isTrusted) {
      const mem = await Members.findOne({ filters: { email: context.user.email }, fields: ['customRole'] });
      const roles = (mem?.customRole ?? '').split(',').map(r => r.trim().toLowerCase());
      isTrusted = roles.includes('pda');
    }
    const maskEmail = (e: string) => isTrusted ? e : (e ? e.replace(/(.{2}).*(@.*)/, '$1•••$2') : '');
    const maskPhone = (p: string) => isTrusted ? p : (p ? p.replace(/.(?=.{4})/g, '•') : '');

    // Map to output shape
    let mapped = filtered.map(a => ({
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

    // Server-side search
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
