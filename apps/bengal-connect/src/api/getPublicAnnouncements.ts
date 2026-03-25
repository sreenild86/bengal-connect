import { z } from 'zod';
import { createEndpoint, Announcements } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Get published announcements',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    announcements: z.array(z.object({
      id: z.string(),
      title: z.string().optional(),
      content: z.string().optional(),
      category: z.string().optional(),
      location: z.string().optional(),
      eventDate: z.string().optional(),
      createdAt: z.string().optional(),
    })),
  }),
  execute: async () => {
    const { records } = await Announcements.findAll({ filters: { status: 'Published' } });
    return { announcements: records };
  },
});
