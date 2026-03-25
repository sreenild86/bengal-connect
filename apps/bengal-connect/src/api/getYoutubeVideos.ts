import { z } from 'zod';
import { createEndpoint, YouTubeVideos } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Get all active YouTube videos sorted by sortOrder for the home page',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    videos: z.array(z.object({
      id: z.string(),
      title: z.string(),
      youTubeUrl: z.string(),
      description: z.string().optional(),
      sortOrder: z.number().optional(),
    })),
  }),
  execute: async () => {
    const { records } = await YouTubeVideos.findAll({
      filters: { active: true },
      limit: 50,
    });
    const videos = records
      .sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99))
      .filter(v => v.youTubeUrl)
      .map(v => ({
        id: v.id,
        title: v.title ?? '',
        youTubeUrl: v.youTubeUrl ?? '',
        description: v.description ?? undefined,
        sortOrder: v.sortOrder ?? undefined,
      }));
    return { videos };
  },
});
