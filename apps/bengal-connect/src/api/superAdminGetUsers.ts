import { z } from 'zod';
import { createEndpoint, Users, Members, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Super Admin: get paginated users with server-side search',
  authenticated: true,
  inputSchema: z.object({
    page: z.number().int().min(1).default(1),
    pageSize: z.number().int().min(5).max(50).default(10),
    search: z.string().optional(),
  }),
  outputSchema: z.object({
    users: z.array(z.object({
      id: z.string(),
      email: z.string(),
      firstName: z.string().optional(),
      lastName: z.string().optional(),
      role: z.string().optional(),
      joinedAt: z.string().optional(),
      phone: z.string().optional(),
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

    // Fetch all users and members for phone lookup
    const [usersRes, membersRes] = await Promise.all([
      Users.findAll({ limit: 2000 }),
      Members.findAll({ fields: ['id', 'email', 'phone'], limit: 2000 }),
    ]);

    const phoneByEmail: Record<string, string> = {};
    for (const m of membersRes.records) {
      if (m.email && m.phone) phoneByEmail[m.email.toLowerCase()] = m.phone;
    }

    const isSuperAdmin = context.user.role === 'Super Admin';
    let isTrusted = isSuperAdmin;
    if (!isTrusted) {
      const mem = await Members.findOne({ filters: { email: context.user.email }, fields: ['customRole'] });
      const roles = (mem?.customRole ?? '').split(',').map(r => r.trim().toLowerCase());
      isTrusted = roles.includes('pda');
    }

    let users = usersRes.records.map(u => ({
      id: u.id,
      email: isTrusted ? (u.email ?? '') : (u.email ? u.email.replace(/(.{2}).*(@.*)/, '$1•••$2') : ''),
      firstName: u.firstName,
      lastName: u.lastName,
      role: u.role,
      joinedAt: u.joinedAt,
      phone: isTrusted ? (phoneByEmail[(u.email ?? '').toLowerCase()] ?? '') : ((phoneByEmail[(u.email ?? '').toLowerCase()] ?? '') ? (phoneByEmail[(u.email ?? '').toLowerCase()] ?? '').replace(/.(?=.{4})/g, '•') : ''),
    }));

    // Sort: Super Admin first, then Admin, then Member
    const roleOrder: Record<string, number> = { 'Super Admin': 0, Admin: 1, Member: 2 };
    users.sort((a, b) => (roleOrder[a.role ?? 'Member'] ?? 9) - (roleOrder[b.role ?? 'Member'] ?? 9));

    // Server-side search
    if (input.search?.trim()) {
      const q = input.search.trim().toLowerCase();
      users = users.filter(u =>
        (u.email ?? '').toLowerCase().includes(q) ||
        (u.firstName ?? '').toLowerCase().includes(q) ||
        (u.lastName ?? '').toLowerCase().includes(q) ||
        (u.phone ?? '').includes(q)
      );
    }

    const total = users.length;
    const totalPages = Math.max(1, Math.ceil(total / input.pageSize));
    const page = Math.min(input.page, totalPages);
    const offset = (page - 1) * input.pageSize;
    const paged = users.slice(offset, offset + input.pageSize);

    return { users: paged, total, page, pageSize: input.pageSize, totalPages };
  },
});
