import { z } from 'zod';
import { createEndpoint, Media, Members, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Allow approved members to upload media (auto-published)',
  authenticated: true,
  inputSchema: z.object({
    title: z.string(),
    caption: z.string().optional(),
    mediaType: z.enum(['Image', 'Video']),
    mediaUrl: z.string(),
    folderId: z.string().optional(),
  }),
  outputSchema: z.object({ success: z.boolean(), id: z.string() }),
  execute: async ({ input, context }) => {
    const member = await Members.findOne({ filters: { email: context.user.email } });
    if (!member || member.status !== 'Approved') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Only approved members can upload media' });
    }
    const created = await Media.create({
      record: {
        title: input.title,
        caption: input.caption,
        mediaType: input.mediaType,
        mediaUrl: input.mediaUrl,
        status: 'Published',
        folder: input.folderId || undefined,
        uploadedAt: new Date().toISOString(),
        uploadedBy: member.fullName || context.user.email,
      },
    });
    return { success: true, id: created.id };
  },
});
