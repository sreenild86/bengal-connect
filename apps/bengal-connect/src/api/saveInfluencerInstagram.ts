import { z } from 'zod';
import { createEndpoint, InfluencerRequests, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  description: 'Member requests to edit their influencer links. Resets status to Pending for admin re-approval.',
  inputSchema: z.object({
    instagramLink: z.string().optional(),
    youtubeLink: z.string().optional(),
  }),
  outputSchema: z.object({ success: z.boolean(), message: z.string() }),
  execute: async ({ input, context }) => {
    const req = await InfluencerRequests.findOne({ filters: { memberEmail: context.user.email } });
    if (!req) throw new ZiteError({ code: 'NOT_FOUND', message: 'No influencer request found.' });

    if (!input.instagramLink?.trim() && !input.youtubeLink?.trim()) {
      throw new ZiteError({ code: 'BAD_REQUEST', message: 'Please provide at least one link.' });
    }

    // Validate Instagram URL if provided
    if (input.instagramLink?.trim()) {
      const url = input.instagramLink.toLowerCase();
      if (!url.includes('instagram.com/')) {
        throw new ZiteError({ code: 'BAD_REQUEST', message: 'Please provide a valid Instagram profile URL.' });
      }
    }

    // Validate YouTube URL if provided
    if (input.youtubeLink?.trim()) {
      const url = input.youtubeLink.toLowerCase();
      if (!url.includes('youtube.com/') && !url.includes('youtu.be/')) {
        throw new ZiteError({ code: 'BAD_REQUEST', message: 'Please provide a valid YouTube channel URL.' });
      }
    }

    // Update links and reset status to Pending for re-approval
    await InfluencerRequests.update({
      id: req.id,
      record: {
        instagramLink: input.instagramLink?.trim() || '',
        youTubeLink: input.youtubeLink?.trim() || '',
        status: 'Pending',
        adminNotes: '',
      },
    });

    return { success: true, message: 'Your links have been updated and sent for admin re-approval.' };
  },
});
