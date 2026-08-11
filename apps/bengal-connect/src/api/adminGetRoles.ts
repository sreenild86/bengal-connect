import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { paginateAll } from '../lib/dbHelpers';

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
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });

    const isSuperAdmin = context.user.role === 'Super Admin';
    let isTrusted = isSuperAdmin;
    if (!isTrusted) {
      const mem = await zite.members.findOne({ filters: { email: context.user.email }, fields: ['customRole'] });
      const roles = (mem?.customRole ?? '').split(',').map(r => r.trim().toLowerCase());
      isTrusted = roles.includes('pda');
    }

    // Fetch roles
    const rolesResult = await zite.customRoles.findAll({ limit: 200 });
    const roleNames = rolesResult.records.map(r => r.roleName ?? '').filter(Boolean);

    // Only fetch members who have a customRole set, by searching for each role name
    // This avoids paginating through ALL members
    const seen = new Set<string>();
    const assignedMembers: Array<{ id: string; fullName: string; email: string; phone?: string; customRoles: string[] }> = [];

    const maskEmail = (e: string) => isTrusted ? e : (e ? e.replace(/(.{2}).*(@.*)/, '$1•••$2') : '');
    const maskPhone = (p: string) => isTrusted ? p : (p ? p.replace(/.(?=.{4})/g, '•') : '');

    // Fetch members for each role using contains filter (much faster than fetching all)
    const roleSearches = roleNames.map(roleName =>
      zite.members.findAll({
        filters: { status: 'Approved', customRole: { contains: roleName } },
        limit: 500,
        fields: ['fullName', 'email', 'phone', 'customRole'],
      })
    );

    const results = await Promise.all(roleSearches);
    for (const result of results) {
      for (const m of result.records) {
        if (seen.has(m.id)) continue;
        seen.add(m.id);
        assignedMembers.push({
          id: m.id,
          fullName: m.fullName ?? '—',
          email: maskEmail(m.email ?? ''),
          phone: m.phone ? maskPhone(m.phone) : undefined,
          customRoles: m.customRole!.split(',').map(s => s.trim()).filter(Boolean),
        });
      }
    }

    return {
      roles: rolesResult.records.map(r => ({ id: r.id, name: r.roleName ?? '', description: r.description, color: r.color })),
      assignedMembers,
    };
  },
});
