import { z } from 'zod';
import { createEndpoint, EventHistory, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Get all archived event/tournament history records',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    history: z.array(z.object({
      id: z.string(),
      title: z.string(),
      type: z.string(),
      eventDate: z.string().optional(),
      location: z.string().optional(),
      archivedAt: z.string().optional(),
      registrationCount: z.number().optional(),
      sourceId: z.string().optional(),
    })),
  }),
  execute: async ({ context }) => {
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    }

    const { records } = await EventHistory.findAll({
      limit: 500,
      fields: ['title', 'type', 'eventDate', 'location', 'archivedAt', 'registrationCount', 'sourceId'],
    });

    return {
      history: records.map(r => ({
        id: r.id,
        title: r.title ?? '',
        type: r.type ?? 'Event',
        eventDate: r.eventDate,
        location: r.location,
        archivedAt: r.archivedAt,
        registrationCount: r.registrationCount ?? 0,
        sourceId: r.sourceId,
      })),
    };
  },
});
