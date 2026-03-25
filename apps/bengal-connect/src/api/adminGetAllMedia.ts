import { z } from 'zod';
import { createEndpoint, Media, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Admin: get all media including drafts for preview',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    media: z.array(z.object({
      id: z.string(),
      title: z.string().optional(),
      caption: z.string().optional(),
      mediaType: z.string().optional(),
      mediaUrl: z.string().optional(),
      status: z.string().optional(),
      uploadedAt: z.string().optional(),
    })),
  }),
  execute: async ({ context }) => {
    if (context.user.role !== 'Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    const { records } = await Media.findAll({});
    return { media: records };
  },
});
