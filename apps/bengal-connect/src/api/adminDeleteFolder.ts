import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  description: 'Admin: delete a media folder, optionally with all its media',
  authenticated: true,
  inputSchema: z.object({
    id: z.string(),
    withMedia: z.boolean().optional(),
  }),
  outputSchema: z.object({ success: z.boolean(), mediaDeleted: z.number() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });

    let mediaDeleted = 0;
    if (input.withMedia) {
      const mediaRes = await zite.media.findAll({ limit: 2000 });
      const folderMedia = mediaRes.records.filter(m => {
        const fId = Array.isArray(m.folder) ? m.folder[0] : m.folder;
        return fId === input.id;
      });
      await Promise.all(folderMedia.map(m => zite.media.delete({ id: m.id })));
      mediaDeleted = folderMedia.length;
    }

    await zite.mediaFolders.delete({ id: input.id });
    return { success: true, mediaDeleted };
  },
});
