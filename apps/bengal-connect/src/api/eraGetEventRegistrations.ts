import { z } from 'zod';
import { createEndpoint, EventRegistrations, Events, Members, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({ eventId: z.string().optional() }),
  outputSchema: z.object({
    events: z.array(z.object({ id: z.string(), eventTitle: z.string() })),
    registrations: z.array(z.object({
      id: z.string(), fullName: z.string(), email: z.string(), phone: z.string(),
      eventId: z.string(), eventTitle: z.string(), status: z.string(),
      entryPassId: z.string(), foodPreference: z.string(), numberOfPeople: z.number(),
      companionNames: z.string(),
      paymentScreenshotUrl: z.string(), registeredAt: z.string(),
      registrationType: z.string(), couponApplied: z.string(), amountPaid: z.number(),
    })),
  }),
  execute: async ({ input, context }) => {
    const isAdmin = context.user.role === 'Admin' || context.user.role === 'Super Admin';
    const member = await Members.findOne({ filters: { email: context.user.email } });
    const roles = (member?.customRole ?? '').split(',').map(s => s.trim().toLowerCase());
    const isERA = roles.some(r => r.includes('era') || r.includes('event'));
    if (!isAdmin && !isERA) throw new ZiteError({ code: 'FORBIDDEN', message: 'Access denied.' });

    const filters: Record<string, unknown> = {};
    if (input.eventId) filters.event = input.eventId;
    // ERA sees only non-rejected; admins see all
    if (!isAdmin) filters.status = { not: 'Rejected' };

    // ERA sees only Published & upcoming events; admins see all
    const eventFilters: Record<string, unknown> = {};
    if (!isAdmin) {
      eventFilters.status = 'Published';
    }

    const [{ records: allEvents }, { records: regs }] = await Promise.all([
      Events.findAll({ filters: eventFilters, limit: 500 }),
      EventRegistrations.findAll({ filters, limit: 2000 }),
    ]);

    // For non-admins, also filter out completed (past) events
    const now = new Date();
    const events = isAdmin
      ? allEvents
      : allEvents.filter(e => {
          if (!e.eventDate) return true; // no date set, show it
          return new Date(e.eventDate) >= now;
        });

    const evtMap = new Map(events.map(e => [e.id, e.eventTitle ?? '—']));

    // For non-admins, only return registrations belonging to visible events
    const visibleEventIds = new Set(events.map(e => e.id));
    const visibleRegs = isAdmin ? regs : regs.filter(r => {
      const eid = Array.isArray(r.event) ? r.event[0] : (r.event ?? '');
      return eid && visibleEventIds.has(eid);
    });

    return {
      events: events.map(e => ({ id: e.id, eventTitle: e.eventTitle ?? '—' })),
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
        };
      }),
    };
  },
});
