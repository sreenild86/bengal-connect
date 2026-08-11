import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  authenticated: true,
  description: 'Returns all videos saved in the Live Event Videos folder',
  inputSchema: z.object({}),
  outputSchema: z.object({
    videos: z.array(z.object({
      id: z.string(),
      title: z.string(),
      mediaUrl: z.string(),
      uploadedAt: z.string(),
    })),
  }),
  execute: async ({ context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    }
    const { records: folders } = await zite.mediaFolders.findAll({
      filters: { folderName: 'Live Event Videos' },
      limit: 1,
    });
    if (folders.length === 0) return { videos: [] };

    const folderId = folders[0].id;
    const { records } = await zite.media.findAll({ filters: { folder: folderId }, limit: 100 });

    return {
      videos: records.map(m => ({
        id: m.id,
        title: m.title ?? 'Untitled Recording',
        mediaUrl: m.mediaUrl ?? '',
        uploadedAt: m.uploadedAt ?? '',
      })).sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt)),
    };
  },
});
