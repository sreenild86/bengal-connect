import { z } from 'zod';
import { createEndpoint, InfluencerRequests } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  inputSchema: z.object({}),
  outputSchema: z.object({
    influencers: z.array(z.object({
      id: z.string(),
      memberName: z.string(),
      instagramLink: z.string(),
      youtubeLink: z.string(),
      profilePhotoUrl: z.string(),
    })),
  }),
  execute: async () => {
    const { records } = await InfluencerRequests.findAll({
      filters: { status: 'Approved' },
    });

    const influencers = records
      .filter(r => (r.instagramLink && r.instagramLink.trim() !== '') || (r.youTubeLink && r.youTubeLink.trim() !== ''))
      .map(r => ({
        id: r.id,
        memberName: r.memberName ?? 'Unknown',
        instagramLink: r.instagramLink ?? '',
        youtubeLink: r.youTubeLink ?? '',
        profilePhotoUrl: r.profilePhotoUrl ?? '',
      }));

    return { influencers };
  },
});
