import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  description: 'Get published announcements',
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
    const { records } = await zite.announcements.findAll({ filters: { status: 'Published' } });
    return { announcements: records };
  },
});
