import { z } from 'zod';
import { createEndpoint, Members } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Get the current user\'s member profile. Returns null profile if not yet registered.',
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
    isProfileComplete: z.boolean(),
    hasRegistered: z.boolean(),
  }),
  execute: async ({ context }) => {
    const { email } = context.user;

    const member = await Members.findOne({ filters: { email } });

    // User has not completed registration — return empty shell, never auto-create
    if (!member) {
      return {
        isProfileComplete: false,
        hasRegistered: false,
        email,
      };
    }

    const profilePhotoUrl = Array.isArray(member.profilePhoto) && member.profilePhoto.length > 0
      ? member.profilePhoto[0].url
      : undefined;

    const isProfileComplete = !!(
      member.fullName &&
      member.phone &&
      member.hometown
    );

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
      customRole: member.customRole || undefined,
      isProfileComplete,
      hasRegistered: true,
    };
  },
});
