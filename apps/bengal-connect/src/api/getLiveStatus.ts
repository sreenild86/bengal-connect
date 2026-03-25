import { z } from 'zod';
import { createEndpoint, SiteSettings, MediaFolders, Media } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Returns live session status, streaming chunks, and last recorded video',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    isLive: z.boolean(),
    liveSessionId: z.string(),
    liveStreamMimeType: z.string(),
    liveChunks: z.array(z.object({ index: z.number(), url: z.string() })),
    liveStartedAt: z.string(),
    liveThumbnailUrl: z.string(),
    liveVideoUrl: z.string(),
    liveVideoTitle: z.string(),
    hasAnyLiveVideos: z.boolean(),
  }),
  execute: async () => {
    // Read all settings
    const { records } = await SiteSettings.findAll({});
    const map: Record<string, string> = {};
    for (const r of records) {
      if (r.settingKey) map[r.settingKey] = r.settingValue ?? '';
    }

    // Parse chunk list
    let liveChunks: Array<{ index: number; url: string }> = [];
    if (map['liveChunks']) {
      try { liveChunks = JSON.parse(map['liveChunks']); } catch {}
    }
    // Sort by index ascending
    liveChunks.sort((a, b) => a.index - b.index);

    // Get latest live video from the folder (source of truth — handles deletions)
    const { records: folders } = await MediaFolders.findAll({
      filters: { folderName: 'Live Event Videos' },
      limit: 1,
    });

    let hasAnyLiveVideos = false;
    let liveVideoUrl = '';
    let liveVideoTitle = '';

    if (folders.length > 0) {
      const { records: media } = await Media.findAll({
        filters: { folder: folders[0].id },
        limit: 500,
      });
      hasAnyLiveVideos = media.length > 0;
      if (media.length > 0) {
        const sorted = [...media].sort((a, b) =>
          (b.uploadedAt ?? '').localeCompare(a.uploadedAt ?? '')
        );
        liveVideoUrl = sorted[0].mediaUrl ?? '';
        liveVideoTitle = sorted[0].title ?? '';
      }
    }

    return {
      isLive: map['liveStatus'] === 'live',
      liveSessionId: map['liveSessionId'] ?? '',
      liveStreamMimeType: map['liveStreamMimeType'] ?? 'video/webm;codecs=vp9,opus',
      liveChunks,
      liveStartedAt: map['liveStartedAt'] ?? '',
      liveThumbnailUrl: map['liveThumbnailUrl'] ?? '',
      liveVideoUrl,
      liveVideoTitle,
      hasAnyLiveVideos,
    };
  },
});
