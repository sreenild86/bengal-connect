import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  description: 'Look up event registration by phone number to view QR code',
  inputSchema: z.object({
    phone: z.string().min(6),
    eventId: z.string(),
  }),
  outputSchema: z.object({
    found: z.boolean(),
    registration: z.object({
      id: z.string(),
      fullName: z.string(),
      phone: z.string(),
      eventTitle: z.string(),
      status: z.string(),
      entryPassId: z.string(),
      numberOfPeople: z.number(),
      companionNames: z.string(),
    }).optional(),
  }),
  execute: async ({ input }) => {
    const { records } = await zite.eventRegistrations.findAll({
      filters: { phone: input.phone, event: input.eventId },
      limit: 1,
    });

    if (records.length === 0) {
      return { found: false };
    }

    const reg = records[0];
    const event = await zite.events.findOne({ id: input.eventId });

    return {
      found: true,
      registration: {
        id: reg.id,
        fullName: reg.fullName ?? '',
        phone: reg.phone ?? '',
        eventTitle: event?.eventTitle ?? '',
        status: reg.status ?? 'Pending',
        entryPassId: reg.entryPassId ?? '',
        numberOfPeople: reg.numberOfPeople ?? 1,
        companionNames: reg.companionNames ?? '',
      },
    };
  },
});
