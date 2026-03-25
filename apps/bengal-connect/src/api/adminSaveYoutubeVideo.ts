import { z } from 'zod';
import { createEndpoint, YouTubeVideos, ZiteError } from 'zite-integrations-backend-sdk';

// Only accept legitimate YouTube URLs — reject any other domain
const YOUTUBE_REGEX = /^https:\/\/(www\.)?(youtube\.com\/(watch\?.*v=|embed\/|shorts\/)|youtu\.be\/)[\w\-]{11}/;

export default createEndpoint({
  description: 'Admin: create or update a YouTube video entry',
  authenticated: true,
  inputSchema: z.object({
    id: z.string().optional(),
    title: z.string().min(1).max(300),
    youTubeUrl: z.string().regex(YOUTUBE_REGEX, 'Must be a valid YouTube URL (youtube.com or youtu.be)').max(500),
    description: z.string().max(2000).optional(),
    sortOrder: z.number().int().optional(),
    active: z.boolean().optional(),
  }),
  outputSchema: z.object({ success: z.boolean(), id: z.string() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });

    if (input.id) {
      await YouTubeVideos.update({
        id: input.id,
        record: {
          title: input.title.trim(),
          youTubeUrl: input.youTubeUrl,
          description: input.description?.trim(),
          sortOrder: input.sortOrder,
          active: input.active ?? true,
        },
      });
      return { success: true, id: input.id };
    } else {
      const created = await YouTubeVideos.create({
        record: {
          title: input.title.trim(),
          youTubeUrl: input.youTubeUrl,
          description: input.description?.trim(),
          sortOrder: input.sortOrder ?? 10,
          active: input.active ?? true,
        },
      });
      return { success: true, id: created.id };
    }
  },
});
