import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { paginateAll } from '../lib/dbHelpers';

export default createEndpoint({
  description: 'Get member registrations with server-side pagination, search, and status filter (admin only)',
  authenticated: true,
  inputSchema: z.object({
    page: z.number().int().min(1).default(1).optional(),
    pageSize: z.number().int().min(5).max(200).default(50).optional(),
    status: z.enum(['All', 'Approved', 'Pending', 'Rejected', 'Verifying']).optional(),
    excludeStatus: z.string().optional(),
    search: z.string().optional(),
    range: z.enum(['week', 'month', 'all']).optional(),
  }),
  outputSchema: z.object({
    members: z.array(z.object({
      id: z.string(),
      fullName: z.string().optional(),
      email: z.string().optional(),
      phone: z.string().optional(),
      dateOfBirth: z.string().optional(),
      hometown: z.string().optional(),
      neighborhoodInBengaluru: z.string().optional(),
      profession: z.string().optional(),
      aboutMe: z.string().optional(),
      interests: z.array(z.string()).optional(),
      status: z.string().optional(),
      registeredAt: z.string().optional(),
      reminderSentAt: z.string().optional(),
      whatsAppMember: z.boolean().optional(),
      customRole: z.string().optional(),
      joinedAs: z.string().optional(),
      gender: z.string().optional(),
    })),
    total: z.number(),
    page: z.number(),
    pageSize: z.number(),
    totalPages: z.number(),
  }),
  execute: async ({ context, input }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });

    const isSuperAdmin = context.user.role === 'Super Admin';
    let isTrusted = isSuperAdmin;
    if (!isTrusted) {
      const member = await zite.members.findOne({ filters: { email: context.user.email }, fields: ['customRole'] });
      const roles = (member?.customRole ?? '').split(',').map(r => r.trim().toLowerCase());
      isTrusted = roles.includes('pda');
    }

    const page = input.page ?? 1;
    const pageSize = input.pageSize ?? 50;
    const statusFilter = input.status ?? 'All';
    const search = input.search?.trim().toLowerCase() ?? '';

    // Build DB filters
    const filters: Record<string, unknown> = {};
    if (statusFilter !== 'All') {
      filters.status = statusFilter;
    }
    if (input.excludeStatus) {
      filters.status = { notEquals: input.excludeStatus };
    }

    const range = input.range ?? 'all';
    if (range !== 'all') {
      const since = new Date();
      since.setDate(since.getDate() - (range === 'week' ? 7 : 30));
      filters.registeredAt = { gte: since.toISOString() };
    }

    let allRecords: Awaited<ReturnType<typeof zite.members.findAll>>['records'];

    if (search) {
      // Search by name using DB-level contains, then post-filter for email/phone
      const byName = await paginateAll(({ offset, limit }) =>
        zite.members.findAll({ filters: { ...filters, fullName: { contains: search } }, limit, offset })
      );
      const byEmail = await paginateAll(({ offset, limit }) =>
        zite.members.findAll({ filters: { ...filters, email: { contains: search } }, limit, offset })
      );
      const byPhone = await paginateAll(({ offset, limit }) =>
        zite.members.findAll({ filters: { ...filters, phone: { contains: search } }, limit, offset })
      );

      // Deduplicate
      const seen = new Set<string>();
      allRecords = [];
      for (const r of [...byName, ...byEmail, ...byPhone]) {
        if (!seen.has(r.id)) {
          seen.add(r.id);
          allRecords.push(r);
        }
      }
    } else {
      // No search — paginate through all matching records
      allRecords = await paginateAll(({ offset, limit }) =>
        zite.members.findAll({ filters, limit, offset })
      );
    }

    // Sort: newest registrations first
    allRecords.sort((a, b) =>
      new Date(b.registeredAt ?? '').getTime() - new Date(a.registeredAt ?? '').getTime()
    );

    const total = allRecords.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(page, totalPages);
    const sliceStart = (safePage - 1) * pageSize;
    const paged = allRecords.slice(sliceStart, sliceStart + pageSize);

    return {
      members: paged.map(m => {
        let joinedAs: string | undefined;
        if (m.customResponses) {
          try {
            const parsed = JSON.parse(m.customResponses);
            joinedAs = parsed['joinedAs'] ?? undefined;
          } catch {}
        }
        return {
          id: m.id,
          fullName: m.fullName,
          email: isTrusted ? m.email : (m.email ? m.email.replace(/(.{2}).*(@.*)/, '$1•••$2') : undefined),
          phone: isTrusted ? m.phone : (m.phone ? m.phone.replace(/.(?=.{4})/g, '•') : undefined),
          dateOfBirth: m.dateOfBirth,
          hometown: m.hometown,
          neighborhoodInBengaluru: m.neighborhoodInBengaluru,
          profession: m.profession,
          aboutMe: m.aboutMe,
          interests: m.interests as string[] | undefined,
          status: m.status,
          registeredAt: m.registeredAt,
          reminderSentAt: m.reminderSentAt,
          whatsAppMember: m.whatsAppMember ?? false,
          customRole: m.customRole,
          joinedAs,
          gender: m.gender ?? undefined,
        };
      }),
      total,
      page: safePage,
      pageSize,
      totalPages,
    };
  },
});
