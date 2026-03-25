import { z } from 'zod';
import { createEndpoint, InfluencerRequests } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    hasRequest: z.boolean(),
    status: z.string().optional(),
    instagramLink: z.string().optional(),
    youtubeLink: z.string().optional(),
    adminNotes: z.string().optional(),
    id: z.string().optional(),
  }),
  execute: async ({ context }) => {
    const req = await InfluencerRequests.findOne({ filters: { memberEmail: context.user.email } });
    if (!req) return { hasRequest: false };
    return {
      hasRequest: true,
      status: req.status ?? 'Pending',
      instagramLink: req.instagramLink ?? undefined,
      youtubeLink: req.youTubeLink ?? undefined,
      adminNotes: req.adminNotes ?? undefined,
      id: req.id,
    };
  },
});
