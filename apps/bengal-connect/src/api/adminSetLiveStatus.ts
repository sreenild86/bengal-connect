import { z } from 'zod';
import { createEndpoint, ZiteError, SiteSettings, MediaFolders, Media } from 'zite-integrations-backend-sdk';

async function upsertSetting(key: string, value: string) {
  const existing = await SiteSettings.findOne({ filters: { settingKey: key } });
  if (existing) {
    await SiteSettings.update({ id: existing.id, record: { settingValue: value } });
  } else {
    await SiteSettings.create({ record: { settingKey: key, settingValue: value } });
  }
}

export default createEndpoint({
  authenticated: true,
  description: 'Admin starts or stops a live recording session',
  inputSchema: z.object({
    action: z.enum(['start', 'stop']),
    mimeType: z.string().optional(),
    videoUrl: z.string().optional(),
    thumbnailUrl: z.string().optional(),
    title: z.string().optional(),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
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
        const { records: folders } = await MediaFolders.findAll({
          filters: { folderName: 'Live Event Videos' },
          limit: 1,
        });

        let folderId: string;
        if (folders.length > 0) {
          folderId = folders[0].id;
        } else {
          const newFolder = await MediaFolders.create({
            record: {
              folderName: 'Live Event Videos',
              description: 'Auto-saved live event recordings',
              status: 'Published',
            },
          });
          folderId = newFolder.id;
        }

        const title = input.title || `Live Recording — ${new Date().toLocaleDateString('en-IN')}`;
        await Media.create({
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
