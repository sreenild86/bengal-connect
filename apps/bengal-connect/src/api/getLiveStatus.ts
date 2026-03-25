import { z } from 'zod';
import { createEndpoint, SiteSettings } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Returns the current live session status and last recorded video',
  inputSchema: z.object({}),
  outputSchema: z.object({
    isLive: z.boolean(),
    liveVideoUrl: z.string(),
    liveThumbnailUrl: z.string(),
    liveVideoTitle: z.string(),
    liveStartedAt: z.string(),
  }),
  execute: async () => {
    const { records } = await SiteSettings.findAll({});
    const map: Record<string, string> = {};
    for (const r of records) {
      if (r.settingKey) map[r.settingKey] = r.settingValue ?? '';
    }

    return {
      isLive: map['liveStatus'] === 'live',
      liveVideoUrl: map['liveVideoUrl'] ?? '',
      liveThumbnailUrl: map['liveThumbnailUrl'] ?? '',
      liveVideoTitle: map['liveVideoTitle'] ?? '',
      liveStartedAt: map['liveStartedAt'] ?? '',
    };
  },
});
