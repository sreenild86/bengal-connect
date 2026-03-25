import { z } from 'zod';
import { createEndpoint, Events } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Get published events',
  inputSchema: z.object({}),
  outputSchema: z.object({
    events: z.array(z.object({
      id: z.string(),
      eventTitle: z.string().optional(),
      description: z.string().optional(),
      location: z.string().optional(),
      eventDate: z.string().optional(),
      status: z.string().optional(),
      coverImageUrl: z.string().optional(),
      maxAttendees: z.number().optional(),
      createdAt: z.string().optional(),
    })),
  }),
  execute: async () => {
    const { records } = await Events.findAll({ filters: { status: 'Published' } });
    return { events: records };
  },
});
