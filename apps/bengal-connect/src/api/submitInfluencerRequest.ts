import { z } from 'zod';
import { createEndpoint, InfluencerRequests, Members } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({
    declaration: z.string().min(10),
  }),
  outputSchema: z.object({ success: z.boolean(), message: z.string() }),
  execute: async ({ input, context }) => {
    // Check if already requested
    const existing = await InfluencerRequests.findOne({ filters: { memberEmail: context.user.email } });
    if (existing) {
      return { success: false, message: 'You have already submitted an influencer request.' };
    }

    // Get member profile photo
    const member = await Members.findOne({ filters: { email: context.user.email } });
    const photoUrl = member?.profilePhoto?.[0]?.url ?? '';

    await InfluencerRequests.create({
      record: {
        memberName: `${context.user.firstName ?? ''} ${context.user.lastName ?? ''}`.trim() || context.user.email,
        memberEmail: context.user.email,
        memberId: context.user.id,
        declaration: input.declaration,
        status: 'Pending',
        profilePhotoUrl: photoUrl,
      },
    });

    return { success: true, message: 'Your influencer request has been submitted for admin review.' };
  },
});
