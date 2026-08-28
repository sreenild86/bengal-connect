import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  description: 'Admin: get all social profile requests',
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
      linkedinLink: z.string(),
      linkedinVisibility: z.string(),
      adminNotes: z.string(),
      profilePhotoUrl: z.string(),
      requestedAt: z.string(),
    })),
  }),
  execute: async ({ context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Admin access required.' });
    }

    const { records } = await zite.influencerRequests.findAll({});
    return {
      requests: records.map(r => ({
        id: r.id,
        memberName: r.memberName ?? '',
        memberEmail: r.memberEmail ?? '',
        declaration: r.declaration ?? '',
        status: r.status ?? 'Pending',
        instagramLink: r.instagramLink ?? '',
        youtubeLink: r.youTubeLink ?? '',
        linkedinLink: r.linkedInLink ?? '',
        linkedinVisibility: r.linkedInVisibility ?? 'Members Only',
        adminNotes: r.adminNotes ?? '',
        profilePhotoUrl: r.profilePhotoUrl ?? '',
        requestedAt: r.requestedAt ?? '',
      })),
    };
  },
});
