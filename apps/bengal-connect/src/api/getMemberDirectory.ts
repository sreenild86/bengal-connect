import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';
import { paginateAll } from '../lib/dbHelpers';

const PAGE_SIZE = 48;

const memberSchema = z.object({
  id: z.string(),
  fullName: z.string(),
  nickname: z.string(),
  hometown: z.string(),
  profession: z.string(),
  profilePhotoUrl: z.string(),
  isSelf: z.boolean(),
  profileHidden: z.boolean(),
  customRoles: z.array(z.object({ name: z.string(), color: z.string() })),
  isAdmin: z.boolean(),
});

export default createEndpoint({
  authenticated: true,
  description: 'Returns approved members for the directory with DB-level search and proper pagination.',
  inputSchema: z.object({
    search: z.string().optional(),
    offset: z.number().optional(),
    roleFilter: z.string().optional(),
  }),
  outputSchema: z.object({
    members: z.array(memberSchema),
    hasMore: z.boolean(),
    total: z.number(),
    availableRoles: z.array(z.object({ name: z.string(), color: z.string() })),
  }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    const search = input.search?.toLowerCase().trim() ?? '';
    const offset = input.offset ?? 0;
    const roleFilter = input.roleFilter?.trim() ?? '';
    const callerEmail = context.user.email;
    const isAdmin = (context.user.role === 'Admin' || context.user.role === 'Super Admin');

    const [rolesResult, adminUsersResult] = await Promise.all([
      zite.customRoles.findAll({ limit: 200 }),
      zite.users.findAll({ filters: { role: { in: ['Admin', 'Super Admin'] } }, limit: 500, fields: ['email'] }),
    ]);

    const validRoleMap = new Map(rolesResult.records.map(r => [r.roleName ?? '', r.color ?? 'blue']));
    const adminEmails = new Set(adminUsersResult.records.map(u => (u.email ?? '').toLowerCase()));
    const availableRoles = rolesResult.records.map(r => ({ name: r.roleName ?? '', color: r.color ?? 'blue' }));

    const toMember = (m: { id: string; fullName?: string; nickname?: string; hometown?: string; profession?: string; profilePhoto?: { url: string }[] | null; email?: string; customRole?: string; profileHidden?: boolean }) => {
      const roleNames = m.customRole ? m.customRole.split(',').map(s => s.trim()).filter(Boolean) : [];
      const customRoles = roleNames
        .filter(name => validRoleMap.has(name))
        .map(name => ({ name, color: validRoleMap.get(name) ?? 'blue' }));
      const hidden = !!(m.profileHidden) && m.email !== callerEmail;
      return {
        id: m.id,
        fullName: hidden ? (m.nickname || 'Anonymous') : (m.fullName ?? ''),
        nickname: m.nickname ?? '',
        hometown: hidden ? '' : (m.hometown ?? ''),
        profession: hidden ? '' : (m.profession ?? ''),
        profilePhotoUrl: hidden ? '' : (m.profilePhoto?.[0]?.url ?? ''),
        isSelf: m.email === callerEmail,
        profileHidden: !!(m.profileHidden),
        customRoles: hidden ? [] : customRoles,
        isAdmin: adminEmails.has((m.email ?? '').toLowerCase()),
      };
    };

    // Use DB-level `contains` filter on fullName when searching,
    // then post-filter for hometown/profession matches.
    // When no search, paginate through all approved members.
    let allRecords: Awaited<ReturnType<typeof zite.members.findAll>>['records'];

    if (search) {
      // Query DB with contains filter on fullName to narrow result set
      const [byName, byHometown, byProfession] = await Promise.all([
        paginateAll(({ offset: o, limit: l }) =>
          zite.members.findAll({ filters: { status: 'Approved', fullName: { contains: search } }, limit: l, offset: o, fields: ['fullName', 'nickname', 'hometown', 'profession', 'profilePhoto', 'email', 'customRole', 'profileHidden'] })
        ),
        paginateAll(({ offset: o, limit: l }) =>
          zite.members.findAll({ filters: { status: 'Approved', hometown: { contains: search } }, limit: l, offset: o, fields: ['fullName', 'nickname', 'hometown', 'profession', 'profilePhoto', 'email', 'customRole', 'profileHidden'] })
        ),
        paginateAll(({ offset: o, limit: l }) =>
          zite.members.findAll({ filters: { status: 'Approved', profession: { contains: search } }, limit: l, offset: o, fields: ['fullName', 'nickname', 'hometown', 'profession', 'profilePhoto', 'email', 'customRole', 'profileHidden'] })
        ),
      ]);

      // Deduplicate by id
      const seen = new Set<string>();
      allRecords = [];
      for (const r of [...byName, ...byHometown, ...byProfession]) {
        if (!seen.has(r.id)) {
          seen.add(r.id);
          allRecords.push(r);
        }
      }
    } else {
      // No search — paginate through all approved members
      allRecords = await paginateAll(({ offset: o, limit: l }) =>
        zite.members.findAll({ filters: { status: 'Approved' }, limit: l, offset: o, fields: ['fullName', 'nickname', 'hometown', 'profession', 'profilePhoto', 'email', 'customRole', 'profileHidden'] })
      );
    }

    let filtered = allRecords;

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
