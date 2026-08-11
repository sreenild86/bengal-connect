import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  authenticated: true,
  description: 'Get all coupons with optional status filter, plus members with custom roles for coupon assignment',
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
    await enrichCurrentUser(context);
    if (context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Super Admin only' });
    }

    const filters: any = {};
    if (input.statusFilter && input.statusFilter !== 'all') {
      filters.status = input.statusFilter;
    }

    const [{ records: coupons }, { records: allMembers }] = await Promise.all([
      zite.discountCoupons.findAll({ filters, limit: 500 }),
      zite.members.findAll({
        filters: { status: 'Approved' },
        limit: 2000,
        fields: ['fullName', 'email', 'phone', 'customRole'],
      }),
    ]);

    // Only members with these specific eligible roles
    const ELIGIBLE_ROLES = ['Cricket Champions', 'Cricket Runners', 'Badminton Finalists', 'Event Performers'];
    const safeMembers = allMembers ?? [];
    const membersWithRoles = safeMembers.filter(m => {
      if (!m.customRole) return false;
      const roles = String(m.customRole).split(',').map(s => s.trim());
      return roles.some(r => ELIGIBLE_ROLES.includes(r));
    });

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
      members: membersWithRoles.map(m => ({
        id: m.id,
        name: m.fullName ?? '',
        email: m.email ?? '',
        phone: m.phone ?? '',
        category: String(m.customRole ?? '').split(',').map(s => s.trim()).filter(r => ELIGIBLE_ROLES.includes(r)).join(', '),
      })),
    };
  },
});
