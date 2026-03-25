import { z } from 'zod';
import { createEndpoint, Media, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Admin: create or update media',
  authenticated: true,
  inputSchema: z.object({
    id: z.string().optional(),
    title: z.string(),
    caption: z.string().optional(),
    mediaType: z.enum(['Image', 'Video']),
    mediaUrl: z.string(),
    status: z.enum(['Draft', 'Published']),
    folderId: z.string().optional(),
  }),
  outputSchema: z.object({ success: z.boolean(), id: z.string() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    const uploaderName = [context.user.firstName, context.user.lastName].filter(Boolean).join(' ') || context.user.email;
    const record = {
      title: input.title,
      caption: input.caption,
      mediaType: input.mediaType,
      mediaUrl: input.mediaUrl,
      status: input.status,
      folder: input.folderId || undefined,
      uploadedBy: uploaderName,
    };
    if (input.id) {
      await Media.update({ id: input.id, record });
      return { success: true, id: input.id };
    }
    const created = await Media.create({ record: { ...record, uploadedAt: new Date().toISOString() } });
    return { success: true, id: created.id };
  },
});
