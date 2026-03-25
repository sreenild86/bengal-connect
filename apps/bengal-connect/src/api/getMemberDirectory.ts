import { z } from 'zod';
import { createEndpoint, Members, Users, CustomRoles } from 'zite-integrations-backend-sdk';

const PAGE_SIZE = 48;

const memberSchema = z.object({
  id: z.string(),
  fullName: z.string(),
  hometown: z.string(),
  profession: z.string(),
  profilePhotoUrl: z.string(),
  isSelf: z.boolean(),
  customRoles: z.array(z.object({ name: z.string(), color: z.string() })),
  isAdmin: z.boolean(),
});

export default createEndpoint({
  authenticated: true,
  description: 'Returns approved members for the directory. Caller always appears first, rest sorted alphabetically.',
  inputSchema: z.object({
    search: z.string().optional(),
    offset: z.number().optional(),
    roleFilter: z.string().optional(), // role name to filter by (admin only)
  }),
  outputSchema: z.object({
    members: z.array(memberSchema),
    hasMore: z.boolean(),
    total: z.number(),
    availableRoles: z.array(z.object({ name: z.string(), color: z.string() })),
  }),
  execute: async ({ input, context }) => {
    const search = input.search?.toLowerCase().trim() ?? '';
    const offset = input.offset ?? 0;
    const roleFilter = input.roleFilter?.trim() ?? '';
    const callerEmail = context.user.email;
    const isAdmin = (context.user.role === 'Admin' || context.user.role === 'Super Admin');

    const [rolesResult, adminUsersResult] = await Promise.all([
      CustomRoles.findAll({ limit: 200 }),
      Users.findAll({ filters: { role: { in: ['Admin', 'Super Admin'] } }, limit: 500, fields: ['email'] }),
    ]);

    const validRoleMap = new Map(rolesResult.records.map(r => [r.roleName ?? '', r.color ?? 'blue']));
    const adminEmails = new Set(adminUsersResult.records.map(u => (u.email ?? '').toLowerCase()));
    const availableRoles = rolesResult.records.map(r => ({ name: r.roleName ?? '', color: r.color ?? 'blue' }));

    const toMember = (m: { id: string; fullName?: string; hometown?: string; profession?: string; profilePhoto?: { url: string }[] | null; email?: string; customRole?: string }) => {
      const roleNames = m.customRole ? m.customRole.split(',').map(s => s.trim()).filter(Boolean) : [];
      const customRoles = roleNames
        .filter(name => validRoleMap.has(name))
        .map(name => ({ name, color: validRoleMap.get(name) ?? 'blue' }));
      return {
        id: m.id,
        fullName: m.fullName ?? '',
        hometown: m.hometown ?? '',
        profession: m.profession ?? '',
        profilePhotoUrl: m.profilePhoto?.[0]?.url ?? '',
        isSelf: m.email === callerEmail,
        customRoles,
        isAdmin: adminEmails.has((m.email ?? '').toLowerCase()),
      };
    };

    const { records: allRecords } = await Members.findAll({
      filters: { status: 'Approved' },
      limit: 2000,
      fields: ['fullName', 'hometown', 'profession', 'profilePhoto', 'email', 'customRole'],
    });

    let filtered = allRecords;

    // Text search
    if (search) {
      filtered = filtered.filter(m =>
        (m.fullName ?? '').toLowerCase().includes(search) ||
        (m.hometown ?? '').toLowerCase().includes(search) ||
        (m.profession ?? '').toLowerCase().includes(search)
      );
    }

    // Role filter — only respected for admins
    if (roleFilter && isAdmin) {
      filtered = filtered.filter(m => {
        const roles = m.customRole ? m.customRole.split(',').map(s => s.trim()).filter(Boolean) : [];
        return roles.includes(roleFilter);
      });
    }

    const sorted = sortWithSelfFirst(filtered, callerEmail);
    const page = sorted.slice(offset, offset + PAGE_SIZE);

    return {
      members: page.map(toMember),
      hasMore: offset + PAGE_SIZE < sorted.length,
      total: sorted.length,
      availableRoles,
    };
  },
});

function sortWithSelfFirst(
  records: { id: string; fullName?: string; email?: string; [key: string]: unknown }[],
  callerEmail: string,
) {
  const self = records.find(m => m.email === callerEmail);
  const rest = records
    .filter(m => m.email !== callerEmail)
    .sort((a, b) => (a.fullName ?? '').localeCompare(b.fullName ?? '', 'en', { sensitivity: 'base' }));
  return self ? [self, ...rest] : rest;
}
