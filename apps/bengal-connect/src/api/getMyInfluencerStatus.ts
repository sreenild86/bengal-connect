import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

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
    await enrichCurrentUser(context);
    const req = await zite.influencerRequests.findOne({ filters: { memberEmail: context.user.email } });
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
