import { z } from 'zod';
import { createEndpoint, Media, MediaFolders, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Admin: get all media including drafts, with folder info',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    media: z.array(z.object({
      id: z.string(),
      title: z.string().optional(),
      caption: z.string().optional(),
      mediaType: z.string().optional(),
      mediaUrl: z.string().optional(),
      status: z.string().optional(),
      uploadedAt: z.string().optional(),
      folderId: z.string().optional(),
    })),
    folders: z.array(z.object({
      id: z.string(),
      folderName: z.string().optional(),
    })),
  }),
  execute: async ({ context }) => {
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    const [mediaRes, foldersRes] = await Promise.all([Media.findAll({}), MediaFolders.findAll({})]);
    const media = mediaRes.records.map(m => ({
      ...m,
      folderId: m.folder ? (Array.isArray(m.folder) ? m.folder[0] : m.folder) : undefined,
    }));
    return { media, folders: foldersRes.records.map(f => ({ id: f.id, folderName: f.folderName })) };
  },
});
