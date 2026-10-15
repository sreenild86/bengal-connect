import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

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
    customRoles: z.array(z.object({ name: z.string(), color: z.string() })),
    isAdmin: z.boolean(),
    isProfileComplete: z.boolean(),
    hasRegistered: z.boolean(),
    customFields: z.record(z.string()).optional(),
    nickname: z.string().optional(),
    profileHidden: z.boolean().optional(),
    gender: z.string().optional(),
    genderLocked: z.boolean().optional(),
    inBbbWhatsApp: z.string().optional(),
    joinedAs: z.string().optional(),
  }),
  execute: async ({ context }) => {
    await enrichCurrentUser(context);
    const { email, role } = context.user;
    const isAdmin = role === 'Admin' || role === 'Super Admin';

    const [member, rolesResult] = await Promise.all([
      zite.members.findOne({ filters: { email } }),
      zite.customRoles.findAll({ limit: 200 }),
    ]);

    const validRoleMap = new Map(rolesResult.records.map(r => [r.roleName ?? '', r.color ?? 'blue']));

    if (!member) {
      return { isProfileComplete: false, hasRegistered: false, email, isAdmin, customRoles: [] as { name: string; color: string }[] };
    }

    const profilePhotoUrl = Array.isArray(member.profilePhoto) && member.profilePhoto.length > 0
      ? member.profilePhoto[0].url
      : undefined;

    const isProfileComplete = !!(member.fullName && member.phone && member.hometown);

    const roleNames = member.customRole ? member.customRole.split(',').map(s => s.trim()).filter(Boolean) : [];
    const customRoles = roleNames
      .filter(name => validRoleMap.has(name))
      .map(name => ({ name, color: validRoleMap.get(name) ?? 'blue' }));

    // Parse custom fields stored as JSON in customResponses
    let customFields: Record<string, string> = {};
    if (member.customResponses) {
      try { customFields = JSON.parse(member.customResponses); } catch {}
    }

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
      customRoles,
      isAdmin,
      isProfileComplete,
      hasRegistered: true,
      customFields,
      nickname: member.nickname,
      profileHidden: member.profileHidden ?? false,
      gender: member.gender ?? undefined,
      // Locked once a real gender is set, or after the one-time change away from "Prefer not to say"
      genderLocked: !!member.gender && (member.gender !== 'Prefer not to say' || customFields['genderChangeUsed'] === 'true'),
      inBbbWhatsApp: customFields['inBbbWhatsApp'],
      joinedAs: customFields['joinedAs'],
    };
  },
});
