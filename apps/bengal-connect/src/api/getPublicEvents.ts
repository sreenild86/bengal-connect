import { z } from 'zod';
import { createEndpoint, Events } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Get published events (public and members-only)',
  authenticated: true,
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
      registrationFormId: z.string().optional(),
      visibility: z.string().optional(),
    })),
  }),
  execute: async () => {
    const { records } = await Events.findAll({ filters: { status: 'Published' } });
    return {
      events: records.map(e => ({
        id: e.id,
        eventTitle: e.eventTitle,
        description: e.description,
        location: e.location,
        eventDate: e.eventDate,
        status: e.status,
        coverImageUrl: e.coverImageUrl,
        maxAttendees: e.maxAttendees,
        createdAt: e.createdAt,
        registrationFormId: e.registrationFormId,
        visibility: (e as any).visibility ?? 'Public',
      })),
    };
  },
});
