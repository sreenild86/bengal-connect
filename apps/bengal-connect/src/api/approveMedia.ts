import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  description: 'Approve or reject pending media uploads (Admin or PAA role)',
  authenticated: true,
  inputSchema: z.object({
    mediaId: z.string(),
    action: z.enum(['approve', 'reject']),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);

    const isAdmin = context.user.role === 'Admin' || context.user.role === 'Super Admin';

    // Check PAA role via customRole on the members table
    let isPAA = false;
    if (!isAdmin) {
      const member = await zite.members.findOne({ filters: { email: context.user.email } });
      if (member?.customRole && member.customRole.toUpperCase().includes('PAA')) {
        isPAA = true;
      }
    }

    if (!isAdmin && !isPAA) {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Only Admins or members with PAA (Photo Approver Access) role can approve photos' });
    }

    const media = await zite.media.findOne({ id: input.mediaId });
    if (!media) {
      throw new ZiteError({ code: 'NOT_FOUND', message: 'Media not found' });
    }

    if (input.action === 'approve') {
      await zite.media.update({ id: input.mediaId, record: { status: 'Published' } });
    } else {
      // Reject = delete the media
      await zite.media.delete({ id: input.mediaId });
    }

    return { success: true };
  },
});
