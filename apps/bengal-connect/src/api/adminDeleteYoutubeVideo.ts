import { z } from 'zod';
import { createEndpoint, YouTubeVideos } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Admin: delete a YouTube video entry',
  authenticated: true,
  inputSchema: z.object({ id: z.string() }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new Error('Admins only');
    await YouTubeVideos.delete({ id: input.id });
    return { success: true };
  },
});
