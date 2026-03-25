import { z } from 'zod';
import { createEndpoint, Members, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({
    query: z.string().min(2),
    limit: z.number().optional(),
  }),
  outputSchema: z.object({
    members: z.array(z.object({
      id: z.string(),
      fullName: z.string(),
      email: z.string(),
      phone: z.string().optional(),
      customRoles: z.array(z.string()),
    })),
  }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin')
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });

    // Check PDA access for unmasked data
    const isSuperAdmin = context.user.role === 'Super Admin';
    let isTrusted = isSuperAdmin;
    if (!isTrusted) {
      const mem = await Members.findOne({ filters: { email: context.user.email }, fields: ['customRole'] });
      const roles = (mem?.customRole ?? '').split(',').map(r => r.trim().toLowerCase());
      isTrusted = roles.includes('pda');
    }

    const q = input.query.trim().toLowerCase();
    const limit = input.limit ?? 20;

    // Search approved members by name, email, or phone — paginate through all
    const allRecords: Awaited<ReturnType<typeof Members.findAll>>['records'] = [];
    let offset = 0;
    let hasMore = true;
    while (hasMore) {
      const batch = await Members.findAll({
        filters: { status: 'Approved' },
        limit: 2000,
        offset,
        fields: ['fullName', 'email', 'phone', 'customRole'],
      });
      allRecords.push(...batch.records);
      hasMore = batch.hasMore;
      offset += batch.records.length;
    }

    const matched = allRecords.filter(m => {
      const name = (m.fullName ?? '').toLowerCase();
      const email = (m.email ?? '').toLowerCase();
      const phone = (m.phone ?? '').toLowerCase();
      const digits = q.replace(/\D/g, '');
      return (
        name.includes(q) ||
        email.includes(q) ||
        phone.includes(q) ||
        (digits.length > 0 && phone.replace(/\D/g, '').includes(digits))
      );
    }).slice(0, limit);

    const maskEmail = (e: string) => isTrusted ? e : (e ? e.replace(/(.{2}).*(@.*)/, '$1•••$2') : '');
    const maskPhone = (p: string) => isTrusted ? p : (p ? p.replace(/.(?=.{4})/g, '•') : '');

    return {
      members: matched.map(m => ({
        id: m.id,
        fullName: m.fullName ?? '—',
        email: maskEmail(m.email ?? ''),
        phone: m.phone ? maskPhone(m.phone) : undefined,
        customRoles: m.customRole ? m.customRole.split(',').map(s => s.trim()).filter(Boolean) : [],
      })),
    };
  },
});
