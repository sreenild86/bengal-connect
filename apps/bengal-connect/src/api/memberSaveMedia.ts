import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

// Explicitly allowed gallery file extensions.
// SVG is intentionally excluded — it can embed JavaScript.
const ALLOWED_IMAGE_EXT = new Set(['jpg', 'jpeg', 'png', 'gif', 'webp', 'heic', 'heif', 'avif']);
const ALLOWED_VIDEO_EXT = new Set(['mp4', 'webm', 'mov', 'avi', 'mkv', 'm4v']);
const ALLOWED_EXT = new Set([...ALLOWED_IMAGE_EXT, ...ALLOWED_VIDEO_EXT]);

function extractExt(url: string): string {
  return (url.split('?')[0].split('.').pop() ?? '').toLowerCase();
}

export default createEndpoint({
  description: 'Allow approved members to upload media (auto-published)',
  authenticated: true,
  inputSchema: z.object({
    title: z.string().min(1).max(200),
    caption: z.string().max(2000).optional(),
    mediaType: z.enum(['Image', 'Video']),
    mediaUrl: z.string().regex(/^https:\/\//, 'Media URL must use HTTPS').max(2000),
    folderId: z.string().optional(),
    visibility: z.enum(['Public', 'Members Only']).optional(),
  }),
  outputSchema: z.object({ success: z.boolean(), id: z.string(), pendingApproval: z.boolean().optional() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    // Validate file extension against the allowlist
    const ext = extractExt(input.mediaUrl);
    if (!ALLOWED_EXT.has(ext)) {
      throw new ZiteError({
        code: 'BAD_REQUEST',
        message: `File type ".${ext || 'unknown'}" is not allowed. Allowed images: jpg, jpeg, png, gif, webp, heic, heif, avif. Allowed videos: mp4, webm, mov, avi, mkv, m4v.`,
      });
    }

    const member = await zite.members.findOne({ filters: { email: context.user.email } });
    if (!member || member.status !== 'Approved') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Only approved members can upload media' });
    }

    // Determine if the target folder is a Photowalk folder (requires approval)
    let needsApproval = false;
    if (input.folderId) {
      const folder = await zite.mediaFolders.findOne({ id: input.folderId });
      if (folder?.folderName && folder.folderName.toLowerCase().includes('photowalk')) {
        needsApproval = true;
      }
    }

    const created = await zite.media.create({
      record: {
        title: input.title.trim(),
        caption: input.caption?.trim(),
        mediaType: input.mediaType,
        mediaUrl: input.mediaUrl,
        status: needsApproval ? 'Pending Approval' : 'Published',
        folder: input.folderId || undefined,
        uploadedAt: new Date().toISOString(),
        uploadedBy: member.fullName || context.user.email,
        visibility: input.visibility ?? 'Public',
      },
    });
    return { success: true, id: created.id, pendingApproval: needsApproval };
  },
});
