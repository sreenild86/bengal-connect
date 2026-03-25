import { z } from 'zod';
import { createEndpoint, Announcements, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Admin: create or update an announcement',
  authenticated: true,
  inputSchema: z.object({
    id: z.string().optional(),
    title: z.string(),
    content: z.string(),
    category: z.enum(['Meetup', 'Event', 'General']),
    location: z.string().optional(),
    eventDate: z.string().optional(),
    status: z.enum(['Draft', 'Published']),
  }),
  outputSchema: z.object({ success: z.boolean(), id: z.string() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    const record = {
      title: input.title,
      content: input.content,
      category: input.category,
      location: input.location,
      eventDate: input.eventDate,
      status: input.status,
    };
    if (input.id) {
      await Announcements.update({ id: input.id, record });
      return { success: true, id: input.id };
    }
    const created = await Announcements.create({ record: { ...record, createdAt: new Date().toISOString() } });
    return { success: true, id: created.id };
  },
});
