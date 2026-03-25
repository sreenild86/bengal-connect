import { z } from 'zod';
import { createEndpoint, Events, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Admin: create or update an event',
  authenticated: true,
  inputSchema: z.object({
    id: z.string().optional(),
    eventTitle: z.string(),
    description: z.string().optional(),
    location: z.string().optional(),
    eventDate: z.string().optional(),
    status: z.enum(['Draft', 'Published', 'Cancelled']),
    coverImageUrl: z.string().optional(),
    maxAttendees: z.number().optional(),
    registrationFormId: z.string().optional(),
  }),
  outputSchema: z.object({ success: z.boolean(), id: z.string() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    const record = {
      eventTitle: input.eventTitle,
      description: input.description,
      location: input.location,
      eventDate: input.eventDate,
      status: input.status,
      coverImageUrl: input.coverImageUrl,
      maxAttendees: input.maxAttendees,
      registrationFormId: input.registrationFormId ?? '',
    };
    if (input.id) {
      await Events.update({ id: input.id, record });
      return { success: true, id: input.id };
    }
    const created = await Events.create({ record: { ...record, createdAt: new Date().toISOString() } });
    return { success: true, id: created.id };
  },
});
