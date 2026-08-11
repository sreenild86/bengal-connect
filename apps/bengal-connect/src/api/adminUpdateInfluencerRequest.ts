import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({
    id: z.string(),
    status: z.enum(['Approved', 'Rejected', 'Pending']).optional(),
    adminNotes: z.string().optional(),
    clearInstagramLink: z.boolean().optional(),
    clearYoutubeLink: z.boolean().optional(),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Admin access required.' });
    }

    const record: Record<string, any> = {};
    if (input.status) record.status = input.status;
    if (input.adminNotes !== undefined) record.adminNotes = input.adminNotes;
    if (input.clearInstagramLink) record.instagramLink = '';
    if (input.clearYoutubeLink) record.youTubeLink = '';

    await zite.influencerRequests.update({ id: input.id, record });

    return { success: true };
  },
});
