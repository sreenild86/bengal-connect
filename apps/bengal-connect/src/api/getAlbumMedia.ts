import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  description: 'Get published media (images & videos) for the animated home album',
  inputSchema: z.object({}),
  outputSchema: z.object({
    items: z.array(z.object({
      id: z.string(),
      title: z.string().optional(),
      caption: z.string().optional(),
      mediaType: z.string().optional(),
      mediaUrl: z.string().optional(),
    })),
  }),
  execute: async () => {
    const { records } = await zite.media.findAll({
      filters: { status: 'Published' },
      limit: 40,
    });
    // Only include items that have a URL and are image or video
    const items = records
      .filter(m => m.mediaUrl)
      .map(m => ({
        id: m.id,
        title: m.title,
        caption: m.caption,
        mediaType: m.mediaType,
        mediaUrl: m.mediaUrl,
      }));
    return { items };
  },
});
