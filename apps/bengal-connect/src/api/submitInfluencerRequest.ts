import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  description: 'Submit a new social profile request with Instagram, YouTube, and/or LinkedIn links',
  authenticated: true,
  inputSchema: z.object({
    declaration: z.string().min(10),
    instagramLink: z.string().optional(),
    youtubeLink: z.string().optional(),
    linkedinLink: z.string().optional(),
    linkedinVisibility: z.enum(['Members Only', 'Public']).optional(),
  }),
  outputSchema: z.object({ success: z.boolean(), message: z.string() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    const existing = await zite.influencerRequests.findOne({ filters: { memberEmail: context.user.email } });
    if (existing) {
      return { success: false, message: 'You have already submitted a social profile request.' };
    }

    if (!input.instagramLink?.trim() && !input.youtubeLink?.trim() && !input.linkedinLink?.trim()) {
      return { success: false, message: 'Please provide at least one link (Instagram, YouTube, or LinkedIn).' };
    }

    const member = await zite.members.findOne({ filters: { email: context.user.email } });
    const photoUrl = member?.profilePhoto?.[0]?.url ?? '';

    await zite.influencerRequests.create({
      record: {
        memberName: `${context.user.firstName ?? ''} ${context.user.lastName ?? ''}`.trim() || context.user.email,
        memberEmail: context.user.email,
        memberId: context.user.id,
        declaration: input.declaration,
        status: 'Pending',
        profilePhotoUrl: photoUrl,
        instagramLink: input.instagramLink?.trim() || '',
        youTubeLink: input.youtubeLink?.trim() || '',
        linkedInLink: input.linkedinLink?.trim() || '',
        linkedInVisibility: input.linkedinVisibility || 'Members Only',
      },
    });

    return { success: true, message: 'Your social profile request has been submitted for admin review.' };
  },
});
