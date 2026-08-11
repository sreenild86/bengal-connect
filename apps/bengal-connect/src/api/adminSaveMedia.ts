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
  description: 'Admin: create or update media',
  authenticated: true,
  inputSchema: z.object({
    id: z.string().optional(),
    title: z.string().min(1).max(200),
    caption: z.string().max(2000).optional(),
    mediaType: z.enum(['Image', 'Video']),
    mediaUrl: z.string().regex(/^https:\/\//, 'Media URL must use HTTPS').max(2000),
    status: z.enum(['Draft', 'Published']),
    folderId: z.string().optional(),
    visibility: z.enum(['Public', 'Members Only']).optional(),
  }),
  outputSchema: z.object({ success: z.boolean(), id: z.string() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });

    // Validate file extension against the allowlist
    const ext = extractExt(input.mediaUrl);
    if (!ALLOWED_EXT.has(ext)) {
      throw new ZiteError({
        code: 'BAD_REQUEST',
        message: `File type ".${ext || 'unknown'}" is not allowed. Allowed images: jpg, jpeg, png, gif, webp, heic, heif, avif. Allowed videos: mp4, webm, mov, avi, mkv, m4v.`,
      });
    }

    const uploaderName = [context.user.firstName, context.user.lastName].filter(Boolean).join(' ') || context.user.email;
    const record = {
      title: input.title.trim(),
      caption: input.caption?.trim(),
      mediaType: input.mediaType,
      mediaUrl: input.mediaUrl,
      status: input.status,
      folder: input.folderId || undefined,
      uploadedBy: uploaderName,
      visibility: input.visibility ?? 'Public',
    };
    if (input.id) {
      await zite.media.update({ id: input.id, record });
      return { success: true, id: input.id };
    }
    const created = await zite.media.create({ record: { ...record, uploadedAt: new Date().toISOString() } });
    return { success: true, id: created.id };
  },
});
