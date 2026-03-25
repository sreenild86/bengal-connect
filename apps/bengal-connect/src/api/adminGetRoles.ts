import { z } from 'zod';
import { createEndpoint, CustomRoles, Members, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    roles: z.array(z.object({ id: z.string(), name: z.string(), description: z.string().optional(), color: z.string().optional() })),
    assignedMembers: z.array(z.object({
      id: z.string(),
      fullName: z.string(),
      email: z.string(),
      phone: z.string().optional(),
      customRoles: z.array(z.string()),
    })),
  }),
  execute: async ({ context }) => {
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });

    // Check PDA access for unmasked data
    const isSuperAdmin = context.user.role === 'Super Admin';
    let isTrusted = isSuperAdmin;
    if (!isTrusted) {
      const mem = await Members.findOne({ filters: { email: context.user.email }, fields: ['customRole'] });
      const roles = (mem?.customRole ?? '').split(',').map(r => r.trim().toLowerCase());
      isTrusted = roles.includes('pda');
    }

    const rolesResult = await CustomRoles.findAll({ limit: 200 });

    // Paginate through all approved members
    const allMembers: Awaited<ReturnType<typeof Members.findAll>>['records'] = [];
    let offset = 0;
    let hasMore = true;
    while (hasMore) {
      const batch = await Members.findAll({
        filters: { status: 'Approved' },
        limit: 2000,
        offset,
        fields: ['fullName', 'email', 'phone', 'customRole'],
      });
      allMembers.push(...batch.records);
      hasMore = batch.hasMore;
      offset += batch.records.length;
    }

    const maskEmail = (e: string) => isTrusted ? e : (e ? e.replace(/(.{2}).*(@.*)/, '$1•••$2') : '');
    const maskPhone = (p: string) => isTrusted ? p : (p ? p.replace(/.(?=.{4})/g, '•') : '');

    // Only return members who have at least one custom role assigned
    const assignedMembers = allMembers
      .filter(m => m.customRole && m.customRole.trim().length > 0)
      .map(m => ({
        id: m.id,
        fullName: m.fullName ?? '—',
        email: maskEmail(m.email ?? ''),
        phone: m.phone ? maskPhone(m.phone) : undefined,
        customRoles: m.customRole!.split(',').map(s => s.trim()).filter(Boolean),
      }));

    return {
      roles: rolesResult.records.map(r => ({ id: r.id, name: r.roleName ?? '', description: r.description, color: r.color })),
      assignedMembers,
    };
  },
});
