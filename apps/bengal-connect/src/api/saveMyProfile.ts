import { z } from 'zod';
import { createEndpoint, Members } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Create or update the current user\'s member profile',
  authenticated: true,
  inputSchema: z.object({
    fullName: z.string(),
    phone: z.string().optional(),
    dateOfBirth: z.string().optional(),
    hometown: z.string().optional(),
    neighborhoodInBengaluru: z.string().optional(),
    profession: z.string().optional(),
    aboutMe: z.string().optional(),
    interests: z.array(z.string()).optional(),
    profilePhotoUrl: z.string().optional(),
  }),
  outputSchema: z.object({ success: z.boolean(), isProfileComplete: z.boolean() }),
  execute: async ({ input, context }) => {
    const { email } = context.user;
    const existing = await Members.findOne({ filters: { email } });

    const record = {
      fullName: input.fullName,
      phone: input.phone,
      dateOfBirth: input.dateOfBirth,
      hometown: input.hometown,
      neighborhoodInBengaluru: input.neighborhoodInBengaluru,
      profession: input.profession,
      aboutMe: input.aboutMe,
      interests: input.interests,
      profilePhoto: input.profilePhotoUrl ? [{ url: input.profilePhotoUrl }] : undefined,
    };

    if (existing) {
      await Members.update({ id: existing.id, record });
    } else {
      await Members.create({
        record: {
          ...record,
          email,
          status: 'Pending',
          registeredAt: new Date().toISOString(),
        },
      });
    }

    const isProfileComplete = !!(input.fullName && input.phone && input.hometown);
    return { success: true, isProfileComplete };
  },
});
