import { z } from 'zod';
import { createEndpoint, InfluencerRequests, Users } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  inputSchema: z.object({}),
  outputSchema: z.object({
    influencers: z.array(z.object({
      id: z.string(),
      memberName: z.string(),
      instagramLink: z.string(),
      youtubeLink: z.string(),
      profilePhotoUrl: z.string(),
      isAdmin: z.boolean(),
    })),
  }),
  execute: async () => {
    const [{ records }, { records: adminUsers }] = await Promise.all([
      InfluencerRequests.findAll({ filters: { status: 'Approved' } }),
      Users.findAll({ filters: { role: { in: ['Admin', 'Super Admin'] } }, fields: ['email'] }),
    ]);

    const adminEmails = new Set(adminUsers.map(u => (u.email ?? '').toLowerCase()));

    const influencers = records
      .filter(r => (r.instagramLink && r.instagramLink.trim() !== '') || (r.youTubeLink && r.youTubeLink.trim() !== ''))
      .map(r => ({
        id: r.id,
        memberName: r.memberName ?? 'Unknown',
        instagramLink: r.instagramLink ?? '',
        youtubeLink: r.youTubeLink ?? '',
        profilePhotoUrl: r.profilePhotoUrl ?? '',
        isAdmin: adminEmails.has((r.memberEmail ?? '').toLowerCase()),
      }))
      .sort((a, b) => (a.isAdmin === b.isAdmin ? 0 : a.isAdmin ? -1 : 1));

    return { influencers };
  },
});
