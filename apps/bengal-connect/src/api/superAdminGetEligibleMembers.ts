import { z } from 'zod';
import { createEndpoint, CouponEligibleMembers, Events, Tournaments, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  description: 'Get coupon eligible members list, plus events/tournaments for import sources',
  inputSchema: z.object({
    categoryFilter: z.enum(['all', 'Player', 'Event Performer', 'Normal Member']).optional(),
  }),
  outputSchema: z.object({
    members: z.array(z.object({
      id: z.string(),
      name: z.string(),
      email: z.string(),
      phone: z.string(),
      category: z.string(),
      source: z.string(),
      eventOrTournament: z.string(),
      couponAssigned: z.boolean(),
      assignedCouponCode: z.string(),
      addedAt: z.string(),
    })),
    events: z.array(z.object({ id: z.string(), name: z.string() })),
    tournaments: z.array(z.object({ id: z.string(), name: z.string() })),
  }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Super Admin only' });
    }

    const filters: any = {};
    if (input.categoryFilter && input.categoryFilter !== 'all') {
      filters.category = input.categoryFilter;
    }

    const [{ records: members }, { records: events }, { records: tournaments }] = await Promise.all([
      CouponEligibleMembers.findAll({ filters, limit: 500 }),
      Events.findAll({ limit: 50, fields: ['eventTitle'] }),
      Tournaments.findAll({ limit: 50, fields: ['tournamentName'] }),
    ]);

    return {
      members: members.map(m => ({
        id: m.id,
        name: m.name ?? '',
        email: m.email ?? '',
        phone: m.phone ?? '',
        category: m.category ?? 'Normal Member',
        source: m.source ?? 'Manual',
        eventOrTournament: m.eventOrTournament ?? '',
        couponAssigned: m.couponAssigned ?? false,
        assignedCouponCode: m.assignedCouponCode ?? '',
        addedAt: m.addedAt ?? '',
      })),
      events: events.map(e => ({ id: e.id, name: e.eventTitle ?? '' })),
      tournaments: tournaments.map(t => ({ id: t.id, name: t.tournamentName ?? '' })),
    };
  },
});
