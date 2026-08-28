import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  authenticated: true,
  description: 'Member updates their social profile links. Resets status to Pending for admin re-approval.',
  inputSchema: z.object({
    instagramLink: z.string().optional(),
    youtubeLink: z.string().optional(),
    linkedinLink: z.string().optional(),
    linkedinVisibility: z.enum(['Members Only', 'Public']).optional(),
  }),
  outputSchema: z.object({ success: z.boolean(), message: z.string() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    const req = await zite.influencerRequests.findOne({ filters: { memberEmail: context.user.email } });
    if (!req) throw new ZiteError({ code: 'NOT_FOUND', message: 'No social profile request found.' });

    if (!input.instagramLink?.trim() && !input.youtubeLink?.trim() && !input.linkedinLink?.trim()) {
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

    // Validate LinkedIn URL if provided
    if (input.linkedinLink?.trim()) {
      const url = input.linkedinLink.toLowerCase();
      if (!url.includes('linkedin.com/')) {
        throw new ZiteError({ code: 'BAD_REQUEST', message: 'Please provide a valid LinkedIn profile URL.' });
      }
    }

    // Update links and reset status to Pending for re-approval
    await zite.influencerRequests.update({
      id: req.id,
      record: {
        instagramLink: input.instagramLink?.trim() || '',
        youTubeLink: input.youtubeLink?.trim() || '',
        linkedInLink: input.linkedinLink?.trim() || '',
        linkedInVisibility: input.linkedinVisibility || req.linkedInVisibility || 'Members Only',
        status: 'Pending',
        adminNotes: '',
      },
    });

    return { success: true, message: 'Your links have been updated and sent for admin re-approval.' };
  },
});
