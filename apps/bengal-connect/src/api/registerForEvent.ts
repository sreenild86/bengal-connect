import { z } from 'zod';
import { createEndpoint, EventRegistrations, Events } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Register for an event with dynamic form field values',
  inputSchema: z.object({
    eventId: z.string(),
    fieldValues: z.record(z.string()),
  }),
  outputSchema: z.object({ success: z.boolean(), message: z.string() }),
  execute: async ({ input }) => {
    const event = await Events.findOne({ id: input.eventId });
    if (!event) throw new Error('Event not found');

    const { fieldValues } = input;

    // Find email value flexibly — match by key name containing 'email' (case-insensitive)
    const emailEntry = Object.entries(fieldValues).find(
      ([k]) => k.toLowerCase().includes('email')
    );
    const email = emailEntry?.[1]?.trim() ?? '';

    // Find full name flexibly
    const nameEntry = Object.entries(fieldValues).find(
      ([k]) => k.toLowerCase().includes('name')
    );
    const fullName = nameEntry?.[1]?.trim() || 'Guest';

    // Find phone flexibly
    const phoneEntry = Object.entries(fieldValues).find(
      ([k]) => k.toLowerCase().includes('phone') || k.toLowerCase().includes('mobile')
    );
    const phone = phoneEntry?.[1]?.trim() ?? '';

    if (!email) throw new Error('Email is required for event registration');

    const existing = await EventRegistrations.findOne({ filters: { email, event: input.eventId } });
    if (existing) return { success: false, message: 'You are already registered for this event.' };

    // Store all fields as custom responses
    const standardKeys = new Set(
      [emailEntry?.[0], nameEntry?.[0], phoneEntry?.[0]].filter(Boolean) as string[]
    );
    const customData: Record<string, string> = {};
    for (const [k, v] of Object.entries(fieldValues)) {
      if (!standardKeys.has(k) && v) customData[k] = v;
    }

    await EventRegistrations.create({
      record: {
        fullName,
        email,
        phone,
        event: input.eventId,
        registeredAt: new Date().toISOString(),
        status: 'Confirmed',
        customResponses: Object.keys(customData).length > 0 ? JSON.stringify(customData) : undefined,
      },
    });
    return { success: true, message: 'Successfully registered!' };
  },
});
