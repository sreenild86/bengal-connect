import { z } from 'zod';
import { createEndpoint, Members, CustomRoles } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: "Get the current user's member profile. Returns null profile if not yet registered.",
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    id: z.string().optional(),
    fullName: z.string().optional(),
    email: z.string().optional(),
    phone: z.string().optional(),
    dateOfBirth: z.string().optional(),
    hometown: z.string().optional(),
    neighborhoodInBengaluru: z.string().optional(),
    profession: z.string().optional(),
    aboutMe: z.string().optional(),
    interests: z.array(z.string()).optional(),
    profilePhotoUrl: z.string().optional(),
    status: z.string().optional(),
    customRole: z.string().optional(),
    customRoleColor: z.string().optional(),
    isAdmin: z.boolean(),
    isProfileComplete: z.boolean(),
    hasRegistered: z.boolean(),
  }),
  execute: async ({ context }) => {
    const { email, role } = context.user;
    const isAdmin = role === 'Admin';

    const [member, rolesResult] = await Promise.all([
      Members.findOne({ filters: { email } }),
      CustomRoles.findAll({ limit: 200 }),
    ]);

    const validRoleMap = new Map(rolesResult.records.map(r => [r.roleName ?? '', r.color ?? 'blue']));

    if (!member) {
      return { isProfileComplete: false, hasRegistered: false, email, isAdmin };
    }

    const profilePhotoUrl = Array.isArray(member.profilePhoto) && member.profilePhoto.length > 0
      ? member.profilePhoto[0].url
      : undefined;

    const isProfileComplete = !!(member.fullName && member.phone && member.hometown);

    const validCustomRole = member.customRole && validRoleMap.has(member.customRole) ? member.customRole : undefined;
    const customRoleColor = validCustomRole ? validRoleMap.get(validCustomRole) : undefined;

    return {
      id: member.id,
      fullName: member.fullName,
      email: member.email,
      phone: member.phone,
      dateOfBirth: member.dateOfBirth,
      hometown: member.hometown,
      neighborhoodInBengaluru: member.neighborhoodInBengaluru,
      profession: member.profession,
      aboutMe: member.aboutMe,
      interests: Array.isArray(member.interests) ? member.interests : [],
      profilePhotoUrl,
      status: member.status,
      customRole: validCustomRole,
      customRoleColor,
      isAdmin,
      isProfileComplete,
      hasRegistered: true,
    };
  },
});
