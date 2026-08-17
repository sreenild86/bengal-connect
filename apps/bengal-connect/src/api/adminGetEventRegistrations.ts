import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { paginateAll } from '../lib/dbHelpers';

export default createEndpoint({
  description: 'Admin: get event registrations with server-side pagination and search',
  authenticated: true,
  inputSchema: z.object({
    eventId: z.string().optional(),
    page: z.number().int().min(1).default(1).optional(),
    pageSize: z.number().int().min(5).max(100).default(25).optional(),
    search: z.string().optional(),
  }),
  outputSchema: z.object({
    events: z.array(z.object({
      id: z.string(),
      eventTitle: z.string().optional(),
      eventMode: z.string().optional(),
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
      amountPaid: z.number().optional(),
      numberOfPeople: z.number().optional(),
      entryPassId: z.string().optional(),
      customResponses: z.string().optional(),
    })),
    total: z.number(),
    page: z.number(),
    pageSize: z.number(),
    totalPages: z.number(),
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

    const page = input.page ?? 1;
    const pageSize = input.pageSize ?? 25;
    const search = (input.search ?? '').trim().toLowerCase();

    const regFilters: Record<string, unknown> = {};
    if (input.eventId) regFilters.event = input.eventId;

    const [eventsAll, regsAll] = await Promise.all([
      paginateAll(({ offset, limit }) => zite.events.findAll({ limit, offset })),
      paginateAll(({ offset, limit }) => zite.eventRegistrations.findAll({ filters: regFilters, limit, offset })),
    ]);

    // Build event lookup map
    const eventMap: Record<string, string> = {};
    const eventModeMap: Record<string, string> = {};
    for (const e of eventsAll) {
      eventMap[e.id] = e.eventTitle ?? '—';
      eventModeMap[e.id] = (e as any).eventMode ?? 'Offline';
    }

    let registrations = regsAll
      .sort((a, b) => new Date(b.registeredAt ?? '').getTime() - new Date(a.registeredAt ?? '').getTime())
      .map(r => {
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
          noOfPeople: r.customResponses ? (() => { try { return JSON.parse(r.customResponses).noOfPeople; } catch { return undefined; } })() : undefined,
          food: r.customResponses ? (() => { try { return JSON.parse(r.customResponses).food; } catch { return undefined; } })() : undefined,
          youAreAccompaniedWithIfAny: r.customResponses ? (() => { try { return JSON.parse(r.customResponses).youAreAccompaniedWithIfAny; } catch { return undefined; } })() : undefined,
          customResponses: r.customResponses,
          amountPaid: r.amountPaid ?? undefined,
          numberOfPeople: r.numberOfPeople ?? undefined,
          entryPassId: r.entryPassId ?? undefined,
        };
      });

    if (search) {
      registrations = registrations.filter(r =>
        (r.fullName ?? '').toLowerCase().includes(search) ||
        (r.email ?? '').toLowerCase().includes(search) ||
        (r.eventTitle ?? '').toLowerCase().includes(search) ||
        (r.status ?? '').toLowerCase().includes(search)
      );
    }

    const total = registrations.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * pageSize;
    const paged = registrations.slice(start, start + pageSize);

    return {
      events: eventsAll.map(e => ({ id: e.id, eventTitle: e.eventTitle, eventMode: (e as any).eventMode ?? 'Offline' })),
      registrations: paged,
      total,
      page: safePage,
      pageSize,
      totalPages,
    };
  },
});
