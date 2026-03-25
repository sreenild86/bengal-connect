import { z } from 'zod';
import { createEndpoint, InfluencerRequests, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({
    instagramLink: z.string().url(),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    const req = await InfluencerRequests.findOne({ filters: { memberEmail: context.user.email } });
    if (!req) throw new ZiteError({ code: 'NOT_FOUND', message: 'No influencer request found.' });
    if (req.status !== 'Approved') throw new ZiteError({ code: 'FORBIDDEN', message: 'Your request has not been approved yet.' });

    // Validate Instagram URL
    const url = input.instagramLink.toLowerCase();
    if (!url.includes('instagram.com/')) {
      throw new ZiteError({ code: 'BAD_REQUEST', message: 'Please provide a valid Instagram profile URL (e.g., https://instagram.com/username).' });
    }

    await InfluencerRequests.update({ id: req.id, record: { instagramLink: input.instagramLink } });
    return { success: true };
  },
});
