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
  customRole: z.string().optional(),
  customRoleColor: z.string().optional(),
  isAdmin: z.boolean(),
});

export default createEndpoint({
  authenticated: true,
  description: 'Returns approved members for the directory. Caller always appears first, rest sorted alphabetically.',
  inputSchema: z.object({
    search: z.string().optional(),
    offset: z.number().optional(),
  }),
  outputSchema: z.object({
    members: z.array(memberSchema),
    hasMore: z.boolean(),
    total: z.number(),
  }),
  execute: async ({ input, context }) => {
    const search = input.search?.toLowerCase().trim() ?? '';
    const offset = input.offset ?? 0;
    const callerEmail = context.user.email;

    // Fetch valid roles and admin emails in parallel
    const [rolesResult, adminUsersResult] = await Promise.all([
      CustomRoles.findAll({ limit: 200 }),
      Users.findAll({ filters: { role: 'Admin' }, limit: 500, fields: ['email'] }),
    ]);

    const validRoleMap = new Map(rolesResult.records.map(r => [r.roleName ?? '', r.color ?? 'blue']));
    const adminEmails = new Set(adminUsersResult.records.map(u => (u.email ?? '').toLowerCase()));

    const toMember = (m: { id: string; fullName?: string; hometown?: string; profession?: string; profilePhoto?: { url: string }[] | null; email?: string; customRole?: string }) => {
      const validCustomRole = m.customRole && validRoleMap.has(m.customRole) ? m.customRole : undefined;
      return {
        id: m.id,
        fullName: m.fullName ?? '',
        hometown: m.hometown ?? '',
        profession: m.profession ?? '',
        profilePhotoUrl: m.profilePhoto?.[0]?.url ?? '',
        isSelf: m.email === callerEmail,
        customRole: validCustomRole,
        customRoleColor: validCustomRole ? validRoleMap.get(validCustomRole) : undefined,
        isAdmin: adminEmails.has((m.email ?? '').toLowerCase()),
      };
    };

    if (search) {
      const { records } = await Members.findAll({
        filters: { status: 'Approved' },
        limit: 2000,
        fields: ['fullName', 'hometown', 'profession', 'profilePhoto', 'email', 'customRole'],
      });

      const filtered = records.filter(m =>
        (m.fullName ?? '').toLowerCase().includes(search) ||
        (m.hometown ?? '').toLowerCase().includes(search) ||
        (m.profession ?? '').toLowerCase().includes(search)
      );

      const sorted = sortWithSelfFirst(filtered, callerEmail);
      const page = sorted.slice(offset, offset + PAGE_SIZE);

      return {
        members: page.map(toMember),
        hasMore: offset + PAGE_SIZE < sorted.length,
        total: sorted.length,
      };
    }

    const { records: allRecords } = await Members.findAll({
      filters: { status: 'Approved' },
      limit: 2000,
      fields: ['fullName', 'hometown', 'profession', 'profilePhoto', 'email', 'customRole'],
    });

    const sorted = sortWithSelfFirst(allRecords, callerEmail);
    const page = sorted.slice(offset, offset + PAGE_SIZE);

    return {
      members: page.map(toMember),
      hasMore: offset + PAGE_SIZE < sorted.length,
      total: sorted.length,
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
