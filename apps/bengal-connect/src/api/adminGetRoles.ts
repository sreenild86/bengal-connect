import { z } from 'zod';
import { createEndpoint, CustomRoles, Members, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    roles: z.array(z.object({ id: z.string(), name: z.string(), description: z.string().optional(), color: z.string().optional() })),
    members: z.array(z.object({ id: z.string(), fullName: z.string(), email: z.string(), phone: z.string().optional(), customRoles: z.array(z.string()) })),
  }),
  execute: async ({ context }) => {
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    const TRUSTED_EMAIL = 'snild1986@gmail.com';
    const isTrusted = context.user.email?.toLowerCase() === TRUSTED_EMAIL;
    const [rolesResult, membersResult] = await Promise.all([
      CustomRoles.findAll({ limit: 200 }),
      Members.findAll({ filters: { status: 'Approved' }, limit: 500 }),
    ]);
    return {
      roles: rolesResult.records.map(r => ({ id: r.id, name: r.roleName ?? '', description: r.description, color: r.color })),
      members: membersResult.records.map(m => ({
        id: m.id,
        fullName: m.fullName ?? '—',
        email: isTrusted ? (m.email ?? '') : (m.email ? m.email.replace(/(.{2}).*(@.*)/, '$1•••$2') : ''),
        phone: isTrusted ? m.phone : (m.phone ? m.phone.replace(/.(?=.{4})/g, '•') : undefined),
        customRoles: m.customRole ? m.customRole.split(',').map(s => s.trim()).filter(Boolean) : [],
      })),
    };
  },
});
