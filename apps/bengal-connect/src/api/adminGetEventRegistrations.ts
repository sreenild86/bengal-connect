import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  description: 'Admin: get event registrations, optionally filtered by event',
  authenticated: true,
  inputSchema: z.object({
    eventId: z.string().optional(),
  }),
  outputSchema: z.object({
    events: z.array(z.object({
      id: z.string(),
      eventTitle: z.string().optional(),
    })),
    registrations: z.array(z.object({
      id: z.string(),
      fullName: z.string().optional(),
      email: z.string().optional(),
      phone: z.string().optional(),
      eventId: z.string().optional(),
      eventTitle: z.string().optional(),
      registeredAt: z.string().optional(),
      status: z.string().optional(),
      noOfPeople: z.string().optional(),
      youAreAccompaniedWithIfAny: z.string().optional(),
      food: z.string().optional(),
      customResponses: z.string().optional(),
    })),
  }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    const isSuperAdmin = context.user.role === 'Super Admin';
    let isTrusted = isSuperAdmin;
    if (!isTrusted) {
      const mem = await zite.members.findOne({ filters: { email: context.user.email }, fields: ['customRole'] });
      const roles = (mem?.customRole ?? '').split(',').map(r => r.trim().toLowerCase());
      isTrusted = roles.includes('pda');
    }

    const [eventsRes, regsRes] = await Promise.all([
      zite.events.findAll({ limit: 500 }),
      zite.eventRegistrations.findAll({
        filters: input.eventId ? { event: input.eventId } : undefined,
        limit: 2000,
      }),
    ]);

    // Build event lookup map
    const eventMap: Record<string, string> = {};
    for (const e of eventsRes.records) {
      eventMap[e.id] = e.eventTitle ?? '—';
    }

    return {
      events: eventsRes.records.map(e => ({ id: e.id, eventTitle: e.eventTitle })),
      registrations: regsRes.records.map(r => {
        const eventId = Array.isArray(r.event) ? r.event[0] : (r.event ?? '');
        return {
          id: r.id,
          fullName: r.fullName,
          email: isTrusted ? r.email : (r.email ? r.email.replace(/(.{2}).*(@.*)/, '$1•••$2') : undefined),
          phone: isTrusted ? r.phone : (r.phone ? r.phone.replace(/.(?=.{4})/g, '•') : undefined),
          eventId,
          eventTitle: eventId ? eventMap[eventId] : undefined,
          registeredAt: r.registeredAt,
          status: r.status,
          noOfPeople: r.customResponses ? JSON.parse(r.customResponses).noOfPeople : undefined,
          food: r.customResponses ? JSON.parse(r.customResponses).food : undefined,
          youAreAccompaniedWithIfAny: r.customResponses ? JSON.parse(r.customResponses).youAreAccompaniedWithIfAny : undefined,
          customResponses: r.customResponses,
        };
      }),
    };
  },
});
