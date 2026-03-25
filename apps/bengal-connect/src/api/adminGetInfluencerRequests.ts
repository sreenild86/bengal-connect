import { z } from 'zod';
import { createEndpoint, InfluencerRequests, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    requests: z.array(z.object({
      id: z.string(),
      memberName: z.string(),
      memberEmail: z.string(),
      declaration: z.string(),
      status: z.string(),
      instagramLink: z.string(),
      youtubeLink: z.string(),
      adminNotes: z.string(),
      profilePhotoUrl: z.string(),
      requestedAt: z.string(),
    })),
  }),
  execute: async ({ context }) => {
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Admin access required.' });
    }

    const { records } = await InfluencerRequests.findAll({});
    return {
      requests: records.map(r => ({
        id: r.id,
        memberName: r.memberName ?? '',
        memberEmail: r.memberEmail ?? '',
        declaration: r.declaration ?? '',
        status: r.status ?? 'Pending',
        instagramLink: r.instagramLink ?? '',
        youtubeLink: r.youTubeLink ?? '',
        adminNotes: r.adminNotes ?? '',
        profilePhotoUrl: r.profilePhotoUrl ?? '',
        requestedAt: r.requestedAt ?? '',
      })),
    };
  },
});
