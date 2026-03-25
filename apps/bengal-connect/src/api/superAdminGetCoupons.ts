import { z } from 'zod';
import { createEndpoint, DiscountCoupons, CouponEligibleMembers, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  description: 'Get all coupons with optional status filter, plus eligible members for assignment',
  inputSchema: z.object({
    statusFilter: z.enum(['all', 'Active', 'Used']).optional(),
  }),
  outputSchema: z.object({
    coupons: z.array(z.object({
      id: z.string(),
      couponCode: z.string(),
      discountAmount: z.number(),
      status: z.string(),
      event: z.string(),
      validUntil: z.string(),
      assignedToName: z.string(),
      assignedToEmail: z.string(),
      usedByName: z.string(),
      usedByEmail: z.string(),
      usedAt: z.string(),
    })),
    members: z.array(z.object({
      id: z.string(),
      name: z.string(),
      email: z.string(),
      phone: z.string(),
      category: z.string(),
    })),
  }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Super Admin only' });
    }

    const filters: any = {};
    if (input.statusFilter && input.statusFilter !== 'all') {
      filters.status = input.statusFilter;
    }

    const [{ records: coupons }, { records: eligibleMembers }] = await Promise.all([
      DiscountCoupons.findAll({ filters, limit: 500 }),
      CouponEligibleMembers.findAll({ limit: 500 }),
    ]);

    return {
      coupons: coupons.map(c => ({
        id: c.id,
        couponCode: c.couponCode ?? '',
        discountAmount: c.discountAmount ?? 0,
        status: c.status ?? 'Active',
        event: c.event ?? '',
        validUntil: c.validUntil ?? '',
        assignedToName: c.assignedToName ?? '',
        assignedToEmail: c.assignedToEmail ?? '',
        usedByName: c.usedByName ?? '',
        usedByEmail: c.usedByEmail ?? '',
        usedAt: c.usedAt ?? '',
      })),
      members: eligibleMembers.map(m => ({
        id: m.id,
        name: m.name ?? '',
        email: m.email ?? '',
        phone: m.phone ?? '',
        category: m.category ?? 'Normal Member',
      })),
    };
  },
});
