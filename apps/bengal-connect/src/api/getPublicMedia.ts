import { z } from 'zod';
import { createEndpoint, Media } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Get published media',
  inputSchema: z.object({}),
  outputSchema: z.object({
    media: z.array(z.object({
      id: z.string(),
      title: z.string().optional(),
      caption: z.string().optional(),
      mediaType: z.string().optional(),
      mediaUrl: z.string().optional(),
      uploadedAt: z.string().optional(),
    })),
  }),
  execute: async () => {
    const { records } = await Media.findAll({ filters: { status: 'Published' } });
    return { media: records };
  },
});
