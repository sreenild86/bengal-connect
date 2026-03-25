import { z } from 'zod';
import { createEndpoint, EventRegistrations, Events } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Register for an event',
  inputSchema: z.object({
    eventId: z.string(),
    fullName: z.string(),
    email: z.string().email(),
    phone: z.string().optional(),
  }),
  outputSchema: z.object({ success: z.boolean(), message: z.string() }),
  execute: async ({ input }) => {
    const event = await Events.findOne({ id: input.eventId });
    if (!event) throw new Error('Event not found');

    const existing = await EventRegistrations.findOne({
      filters: { email: input.email, event: input.eventId },
    });
    if (existing) return { success: false, message: 'You are already registered for this event.' };

    await EventRegistrations.create({
      record: {
        fullName: input.fullName,
        email: input.email,
        phone: input.phone,
        event: input.eventId,
        registeredAt: new Date().toISOString(),
        status: 'Confirmed',
      },
    });
    return { success: true, message: 'Successfully registered!' };
  },
});
