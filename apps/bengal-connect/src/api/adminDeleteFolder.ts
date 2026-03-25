import { z } from 'zod';
import { createEndpoint, MediaFolders, Media, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Admin: delete a media folder, optionally with all its media',
  authenticated: true,
  inputSchema: z.object({
    id: z.string(),
    withMedia: z.boolean().optional(),
  }),
  outputSchema: z.object({ success: z.boolean(), mediaDeleted: z.number() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });

    let mediaDeleted = 0;
    if (input.withMedia) {
      const mediaRes = await Media.findAll({ limit: 2000 });
      const folderMedia = mediaRes.records.filter(m => {
        const fId = Array.isArray(m.folder) ? m.folder[0] : m.folder;
        return fId === input.id;
      });
      await Promise.all(folderMedia.map(m => Media.delete({ id: m.id })));
      mediaDeleted = folderMedia.length;
    }

    await MediaFolders.delete({ id: input.id });
    return { success: true, mediaDeleted };
  },
});
