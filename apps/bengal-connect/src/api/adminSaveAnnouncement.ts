import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  description: 'Admin: create or update an announcement',
  authenticated: true,
  inputSchema: z.object({
    id: z.string().optional(),
    title: z.string().min(1).max(300),
    content: z.string().min(1).max(10000),
    category: z.enum(['Meetup', 'Event', 'General']),
    location: z.string().max(500).optional(),
    eventDate: z.string().optional(),
    status: z.enum(['Draft', 'Published']),
  }),
  outputSchema: z.object({ success: z.boolean(), id: z.string() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    const record = {
      title: input.title,
      content: input.content,
      category: input.category,
      location: input.location,
      eventDate: input.eventDate,
      status: input.status,
    };
    if (input.id) {
      await zite.announcements.update({ id: input.id, record });
      return { success: true, id: input.id };
    }
    const created = await zite.announcements.create({ record: { ...record, createdAt: new Date().toISOString() } });
    return { success: true, id: created.id };
  },
});
