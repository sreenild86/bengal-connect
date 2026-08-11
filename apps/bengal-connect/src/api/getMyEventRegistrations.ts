import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    registrations: z.array(z.object({
      id: z.string(), eventId: z.string(), eventTitle: z.string(),
      eventDate: z.string(), eventLocation: z.string(),
      status: z.string(), entryPassId: z.string(),
      fullName: z.string(), phone: z.string(),
      foodPreference: z.string(), numberOfPeople: z.number(),
      companionNames: z.string(),
      registeredAt: z.string(),
    })),
  }),
  execute: async ({ context }) => {
    await enrichCurrentUser(context);
    const { records: regs } = await zite.eventRegistrations.findAll({
      filters: { email: context.user.email },
      limit: 200,
    });

    if (regs.length === 0) return { registrations: [] };

    const { records: events } = await zite.events.findAll({ limit: 500 });
    const evtMap = new Map(events.map(e => [e.id, e]));

    return {
      registrations: regs.map(r => {
        const eid = Array.isArray(r.event) ? r.event[0] : (r.event ?? '');
        const evt = eid ? evtMap.get(eid) : undefined;
        return {
          id: r.id, eventId: eid ?? '',
          eventTitle: evt?.eventTitle ?? '', eventDate: evt?.eventDate ?? '',
          eventLocation: evt?.location ?? '',
          status: r.status ?? 'Pending', entryPassId: (r as any).entryPassId ?? '',
          fullName: r.fullName ?? '', phone: r.phone ?? '',
          foodPreference: (r as any).foodPreference ?? '',
          numberOfPeople: (r as any).numberOfPeople ?? 1,
          companionNames: (r as any).companionNames ?? '',
          registeredAt: r.registeredAt ?? '',
        };
      }),
    };
  },
});
