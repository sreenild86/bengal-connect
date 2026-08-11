import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

const ALLOWED_IMAGE_EXT = new Set(['jpg', 'jpeg', 'png', 'gif', 'webp', 'heic', 'heif', 'avif']);
const ALLOWED_VIDEO_EXT = new Set(['mp4', 'webm', 'mov', 'avi', 'mkv', 'm4v']);

function extractExt(url: string): string {
  return (url.split('?')[0].split('.').pop() ?? '').toLowerCase();
}

async function upsertSetting(key: string, value: string) {
  const existing = await zite.siteSettings.findOne({ filters: { settingKey: key } });
  if (existing) {
    await zite.siteSettings.update({ id: existing.id, record: { settingValue: value } });
  } else {
    await zite.siteSettings.create({ record: { settingKey: key, settingValue: value } });
  }
}

export default createEndpoint({
  authenticated: true,
  description: 'Admin starts or stops a live recording session',
  inputSchema: z.object({
    action: z.enum(['start', 'stop']),
    mimeType: z.string().max(100).optional(),
    videoUrl: z.string().regex(/^https:\/\//, 'Must use HTTPS').max(2000).optional(),
    thumbnailUrl: z.string().regex(/^https:\/\//, 'Must use HTTPS').max(2000).optional(),
    title: z.string().max(300).optional(),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    }

    // Validate videoUrl extension
    if (input.videoUrl) {
      const ext = extractExt(input.videoUrl);
      if (!ALLOWED_VIDEO_EXT.has(ext)) {
        throw new ZiteError({
          code: 'BAD_REQUEST',
          message: `Video file ".${ext || 'unknown'}" is not allowed. Allowed video types: mp4, webm, mov, avi, mkv, m4v.`,
        });
      }
    }

    // Validate thumbnailUrl extension
    if (input.thumbnailUrl) {
      const ext = extractExt(input.thumbnailUrl);
      if (!ALLOWED_IMAGE_EXT.has(ext)) {
        throw new ZiteError({
          code: 'BAD_REQUEST',
          message: `Thumbnail ".${ext || 'unknown'}" is not allowed. Allowed image types: jpg, jpeg, png, gif, webp, heic, heif, avif.`,
        });
      }
    }

    if (input.action === 'start') {
      const sessionId = Date.now().toString();
      await upsertSetting('liveStatus', 'live');
      await upsertSetting('liveStartedAt', new Date().toISOString());
      await upsertSetting('liveSessionId', sessionId);
      await upsertSetting('liveChunks', '[]');
      await upsertSetting('liveStreamMimeType', input.mimeType ?? 'video/webm;codecs=vp9,opus');
    } else {
      await upsertSetting('liveStatus', 'offline');
      await upsertSetting('liveChunks', '[]');
      await upsertSetting('liveCurrentFrameUrl', '');

      if (input.videoUrl) {
        const { records: folders } = await zite.mediaFolders.findAll({
          filters: { folderName: 'Live Event Videos' },
          limit: 1,
        });

        let folderId: string;
        if (folders.length > 0) {
          folderId = folders[0].id;
        } else {
          const newFolder = await zite.mediaFolders.create({
            record: {
              folderName: 'Live Event Videos',
              description: 'Auto-saved live event recordings',
              status: 'Published',
            },
          });
          folderId = newFolder.id;
        }

        const title = input.title?.trim() || `Live Recording — ${new Date().toLocaleDateString('en-IN')}`;
        await zite.media.create({
          record: {
            title,
            mediaType: 'Video',
            mediaUrl: input.videoUrl,
            status: 'Published',
            uploadedAt: new Date().toISOString(),
            folder: folderId,
            uploadedBy: context.user.email,
          },
        });

        if (input.thumbnailUrl) {
          await upsertSetting('liveThumbnailUrl', input.thumbnailUrl);
        }
      }
    }

    return { success: true };
  },
});
