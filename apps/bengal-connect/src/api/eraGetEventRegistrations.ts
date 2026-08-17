import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({ eventId: z.string().optional() }),
  outputSchema: z.object({
    events: z.array(z.object({ id: z.string(), eventTitle: z.string(), status: z.string(), eventMode: z.string() })),
    registrations: z.array(z.object({
      id: z.string(), fullName: z.string(), email: z.string(), phone: z.string(),
      eventId: z.string(), eventTitle: z.string(), status: z.string(),
      entryPassId: z.string(), foodPreference: z.string(), numberOfPeople: z.number(),
      companionNames: z.string(),
      paymentScreenshotUrl: z.string(), registeredAt: z.string(),
      registrationType: z.string(), couponApplied: z.string(), amountPaid: z.number(),
      customResponses: z.string().optional(),
    })),
  }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    const isAdmin = context.user.role === 'Admin' || context.user.role === 'Super Admin';
    const member = await zite.members.findOne({ filters: { email: context.user.email } });
    const roles = (member?.customRole ?? '').split(',').map(s => s.trim().toLowerCase());
    const isERA = roles.some(r => r.includes('era') || r.includes('event'));
    if (!isAdmin && !isERA) throw new ZiteError({ code: 'FORBIDDEN', message: 'Access denied.' });

    const filters: Record<string, unknown> = {};
    if (input.eventId) filters.event = input.eventId;
    // ERA sees only non-rejected; admins see all
    if (!isAdmin) filters.status = { not: 'Rejected' };

    // ERA page shows Published + Upcoming events
    const eventFilters: Record<string, unknown> = { status: { in: ['Published', 'Upcoming'] } };

    const [{ records: allEvents }, { records: regs }] = await Promise.all([
      zite.events.findAll({ filters: eventFilters, limit: 500 }),
      zite.eventRegistrations.findAll({ filters, limit: 2000 }),
    ]);

    const events = allEvents;

    const evtMap = new Map(events.map(e => [e.id, e.eventTitle ?? '—']));

    // Only return registrations belonging to published events
    const visibleEventIds = new Set(events.map(e => e.id));
    const visibleRegs = regs.filter(r => {
      const eid = Array.isArray(r.event) ? r.event[0] : (r.event ?? '');
      return eid && visibleEventIds.has(eid);
    });

    return {
      events: events.map(e => ({ id: e.id, eventTitle: e.eventTitle ?? '—', status: e.status ?? 'Published', eventMode: (e as any).eventMode ?? 'Offline' })),
      registrations: visibleRegs.map(r => {
        const eid = Array.isArray(r.event) ? r.event[0] : (r.event ?? '');
        return {
          id: r.id, fullName: r.fullName ?? '', email: r.email ?? '', phone: r.phone ?? '',
          eventId: eid ?? '', eventTitle: eid ? (evtMap.get(eid) ?? '') : '',
          status: r.status ?? 'Pending', entryPassId: (r as any).entryPassId ?? '',
          foodPreference: (r as any).foodPreference ?? '',
          numberOfPeople: (r as any).numberOfPeople ?? 1,
          companionNames: (r as any).companionNames ?? '',
          paymentScreenshotUrl: (r as any).paymentScreenshot?.[0]?.url ?? '',
          registeredAt: r.registeredAt ?? '',
          registrationType: r.registrationType ?? 'Member',
          couponApplied: r.couponApplied ?? '',
          amountPaid: r.amountPaid ?? 849,
          customResponses: r.customResponses ?? undefined,
        };
      }),
    };
  },
});
