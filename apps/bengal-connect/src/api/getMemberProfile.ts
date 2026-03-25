import { z } from 'zod';
import { createEndpoint, Members, EventRegistrations, Users, CustomRoles, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  description: 'Returns full profile of a single approved member (excluding email and phone)',
  inputSchema: z.object({ memberId: z.string() }),
  outputSchema: z.object({
    member: z.object({
      id: z.string(),
      fullName: z.string(),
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
    }),
  }),
  execute: async ({ input }) => {
    const [m, rolesResult, adminUsers] = await Promise.all([
      Members.findOne({ id: input.memberId }),
      CustomRoles.findAll({ limit: 200 }),
      Users.findAll({ filters: { role: { in: ['Admin', 'Super Admin'] } }, limit: 500, fields: ['email'] }),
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
      const { records } = await EventRegistrations.findAll({
        filters: { fullName: m.fullName },
        limit: 2000,
        fields: ['id'],
      });
      eventCount = records.length;
    }

    return {
      member: {
        id: m.id,
        fullName: m.fullName ?? '',
        profilePhotoUrl: m.profilePhoto?.[0]?.url ?? '',
        hometown: m.hometown ?? '',
        neighborhoodInBengaluru: m.neighborhoodInBengaluru ?? '',
        profession: m.profession ?? '',
        aboutMe: m.aboutMe ?? '',
        interests: m.interests ?? [],
        registeredAt: m.registeredAt,
        eventCount,
        customRoles,
        isAdmin,
      },
    };
  },
});
