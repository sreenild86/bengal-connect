import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  description: 'Get pending-approval media for Admin or PAA users',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    pendingMedia: z.array(z.object({
      id: z.string(),
      title: z.string().optional(),
      caption: z.string().optional(),
      mediaType: z.string().optional(),
      mediaUrl: z.string().optional(),
      uploadedAt: z.string().optional(),
      uploadedBy: z.string().optional(),
      folderId: z.string().optional(),
      folderName: z.string().optional(),
    })),
    canApprove: z.boolean(),
  }),
  execute: async ({ context }) => {
    await enrichCurrentUser(context);

    const isAdmin = context.user.role === 'Admin' || context.user.role === 'Super Admin';

    let isPAA = false;
    if (!isAdmin) {
      const member = await zite.members.findOne({ filters: { email: context.user.email } });
      if (member?.customRole && member.customRole.toUpperCase().includes('PAA')) {
        isPAA = true;
      }
    }

    if (!isAdmin && !isPAA) {
      return { pendingMedia: [], canApprove: false };
    }

    const { records } = await zite.media.findAll({
      filters: { status: 'Pending Approval' },
      limit: 500,
    });

    // Get folder names
    const folderIds = [...new Set(records.map(m => {
      const fId = Array.isArray(m.folder) ? m.folder[0] : m.folder;
      return fId;
    }).filter(Boolean))] as string[];

    const foldersMap: Record<string, string> = {};
    if (folderIds.length > 0) {
      const { records: folders } = await zite.mediaFolders.findAll({});
      for (const f of folders) {
        foldersMap[f.id] = f.folderName ?? 'Untitled';
      }
    }

    const pendingMedia = records.map(m => {
      const fId = Array.isArray(m.folder) ? m.folder[0] : m.folder;
      return {
        id: m.id,
        title: m.title,
        caption: m.caption,
        mediaType: m.mediaType,
        mediaUrl: m.mediaUrl,
        uploadedAt: m.uploadedAt,
        uploadedBy: m.uploadedBy,
        folderId: fId ?? undefined,
        folderName: fId ? foldersMap[fId] : undefined,
      };
    });

    return { pendingMedia, canApprove: true };
  },
});
