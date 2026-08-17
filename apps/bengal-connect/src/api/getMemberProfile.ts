import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { enrichCurrentUser } from '../lib/currentUser';

export default createEndpoint({
  authenticated: true,
  description: 'Returns full profile of a single approved member (excluding email and phone)',
  inputSchema: z.object({ memberId: z.string() }),
  outputSchema: z.object({
    member: z.object({
      id: z.string(),
      fullName: z.string(),
      nickname: z.string(),
      profilePhotoUrl: z.string(),
      hometown: z.string(),
      neighborhoodInBengaluru: z.string(),
      profession: z.string(),
      aboutMe: z.string(),
      interests: z.array(z.string()),
      registeredAt: z.string().optional(),
      eventCount: z.number(),
      customRoles: z.array(z.object({ name: z.string(), color: z.string() })),
      isAdmin: z.boolean(),
      profileHidden: z.boolean(),
    }),
  }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    const callerIsAdmin = context.user.role === 'Admin' || context.user.role === 'Super Admin';

    const [m, rolesResult, adminUsers] = await Promise.all([
      zite.members.findOne({ id: input.memberId }),
      zite.customRoles.findAll({ limit: 200 }),
      zite.users.findAll({ filters: { role: { in: ['Admin', 'Super Admin'] } }, limit: 500, fields: ['email'] }),
    ]);

    if (!m || m.status !== 'Approved') {
      throw new ZiteError({ code: 'NOT_FOUND', message: 'Member not found' });
    }

    const validRoleMap = new Map(rolesResult.records.map(r => [r.roleName ?? '', r.color ?? 'blue']));
    const adminEmails = new Set(adminUsers.records.map(u => (u.email ?? '').toLowerCase()));

    const roleNames = m.customRole ? m.customRole.split(',').map(s => s.trim()).filter(Boolean) : [];
    const customRoles = roleNames
      .filter(name => validRoleMap.has(name))
      .map(name => ({ name, color: validRoleMap.get(name) ?? 'blue' }));

    const isAdmin = adminEmails.has((m.email ?? '').toLowerCase());

    let eventCount = 0;
    if (m.fullName) {
      const { records } = await zite.eventRegistrations.findAll({
        filters: { fullName: m.fullName },
        limit: 2000,
        fields: ['id'],
      });
      eventCount = records.length;
    }

    // If profile is hidden and caller is not admin and not self, mask details
    const isSelf = (m.email ?? '').toLowerCase() === context.user.email.toLowerCase();
    const hidden = !!(m.profileHidden) && !callerIsAdmin && !isSelf;

    return {
      member: {
        id: m.id,
        fullName: hidden ? (m.nickname || 'Anonymous') : (m.fullName ?? ''),
        nickname: m.nickname ?? '',
        profilePhotoUrl: hidden ? '' : (m.profilePhoto?.[0]?.url ?? ''),
        hometown: hidden ? '' : (m.hometown ?? ''),
        neighborhoodInBengaluru: hidden ? '' : (m.neighborhoodInBengaluru ?? ''),
        profession: hidden ? '' : (m.profession ?? ''),
        aboutMe: hidden ? '' : (m.aboutMe ?? ''),
        interests: hidden ? [] : (m.interests ?? []),
        registeredAt: hidden ? undefined : m.registeredAt,
        eventCount: hidden ? 0 : eventCount,
        customRoles: hidden ? [] : customRoles,
        isAdmin,
        profileHidden: !!(m.profileHidden),
      },
    };
  },
});
