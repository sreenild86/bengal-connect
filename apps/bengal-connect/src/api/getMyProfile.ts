import { z } from 'zod';
import { createEndpoint, Members } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Get the current user\'s member profile, auto-creating one if it doesn\'t exist',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    id: z.string(),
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
    isProfileComplete: z.boolean(),
  }),
  execute: async ({ context }) => {
    const { email, firstName, lastName } = context.user;

    let member = await Members.findOne({ filters: { email } });

    // Auto-create a member record if the user has signed up but has none
    // Don't overwrite if they have a Verifying record (mid email-verification flow)
    if (!member) {
      const autoName = [firstName, lastName].filter(Boolean).join(' ') || email;
      member = await Members.create({
        record: {
          fullName: autoName,
          email,
          status: 'Pending',
          registeredAt: new Date().toISOString(),
        },
      });
    }

    const profilePhotoUrl = Array.isArray(member.profilePhoto) && member.profilePhoto.length > 0
      ? member.profilePhoto[0].url
      : undefined;

    // Profile is complete when key fields are filled in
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
      isProfileComplete,
    };
  },
});
