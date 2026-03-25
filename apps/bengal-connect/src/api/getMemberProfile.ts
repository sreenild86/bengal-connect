import { z } from 'zod';
import { createEndpoint, Members, ZiteError } from 'zite-integrations-backend-sdk';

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
    }),
  }),
  execute: async ({ input }) => {
    const m = await Members.findOne({ id: input.memberId });
    if (!m || m.status !== 'Approved') {
      throw new ZiteError({ code: 'NOT_FOUND', message: 'Member not found' });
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
      },
    };
  },
});
