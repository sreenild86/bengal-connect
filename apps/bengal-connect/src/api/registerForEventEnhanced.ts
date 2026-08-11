import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({
    eventId: z.string(),
    paymentScreenshotUrl: z.string(),
    foodPreference: z.string().optional(),
    numberOfPeople: z.number().int().min(1).max(20),
    companionNames: z.string().optional(),
    couponCode: z.string().optional(),
  }),
  outputSchema: z.object({ success: z.boolean(), entryPassId: z.string() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    const member = await zite.members.findOne({ filters: { email: context.user.email, status: 'Approved' } });
    if (!member) throw new ZiteError({ code: 'FORBIDDEN', message: 'Only approved members can register for events.' });

    const event = await zite.events.findOne({ id: input.eventId });
    if (!event) throw new ZiteError({ code: 'NOT_FOUND', message: 'Event not found.' });

    // Allow Published and Upcoming events
    if (event.status !== 'Published' && event.status !== 'Upcoming') {
      throw new ZiteError({ code: 'BAD_REQUEST', message: 'Event is not open for registration.' });
    }

    // For Upcoming events, check member has an allowed role
    if (event.status === 'Upcoming') {
      const allowedRoles = ((event as any).allowedRoles ?? '').split(',').map((s: string) => s.trim()).filter(Boolean);
      if (allowedRoles.length > 0) {
        const memberRoles = (member.customRole ?? '').split(',').map((s: string) => s.trim()).filter(Boolean);
        if (!memberRoles.some(r => allowedRoles.includes(r))) {
          throw new ZiteError({ code: 'FORBIDDEN', message: 'You do not have the required role to register for this event.' });
        }
      }
    }

    // Sold-out check: only eligible role members (who haven't already registered) can register
    if ((event as any).soldOut) {
      const allowedRoles = ((event as any).allowedRoles ?? '').split(',').map((s: string) => s.trim()).filter(Boolean);
      const memberRoles = (member.customRole ?? '').split(',').map((s: string) => s.trim()).filter(Boolean);
      const hasEligibleRole = allowedRoles.length > 0 && memberRoles.some(r => allowedRoles.includes(r));
      if (!hasEligibleRole) {
        throw new ZiteError({ code: 'BAD_REQUEST', message: 'This event is sold out.' });
      }
    }

    // Check existing (allow re-registration if rejected)
    const { records: existing } = await zite.eventRegistrations.findAll({
      filters: { email: context.user.email, event: input.eventId },
      limit: 10,
    });
    const prev = existing[0];
    if (prev) {
      if (prev.status === 'Rejected') {
        await zite.eventRegistrations.delete({ id: prev.id });
      } else {
        throw new ZiteError({ code: 'CONFLICT', message: 'You have already registered for this event.' });
      }
    }

    // Check max attendees
    if (event.maxAttendees && event.maxAttendees > 0) {
      const { records: all } = await zite.eventRegistrations.findAll({
        filters: { event: input.eventId, status: { not: 'Rejected' } },
        limit: 2000,
        fields: ['id'],
      });
      if (all.length >= event.maxAttendees) {
        throw new ZiteError({ code: 'BAD_REQUEST', message: 'This event has reached maximum registrations.' });
      }
    }

    // Validate coupon if provided
    let validCoupon: any = null;
    if (input.couponCode) {
      const code = input.couponCode.trim().toUpperCase();
      const coupon = await zite.discountCoupons.findOne({ filters: { couponCode: code } });
      if (!coupon) throw new ZiteError({ code: 'BAD_REQUEST', message: 'Invalid coupon code.' });
      if (coupon.status === 'Used') throw new ZiteError({ code: 'BAD_REQUEST', message: 'This coupon has already been used.' });
      validCoupon = coupon;
    }

    const entryPassId = `EVT-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

    const discountAmount = validCoupon ? (validCoupon.discountAmount ?? 250) : 0;
    const amountPaid = (849 * input.numberOfPeople) - discountAmount;

    await zite.eventRegistrations.create({
      record: {
        fullName: member.fullName ?? context.user.firstName ?? '',
        email: context.user.email,
        phone: member.phone ?? '',
        event: input.eventId,
        registeredAt: new Date().toISOString(),
        status: 'Pending',
        entryPassId,
        foodPreference: input.foodPreference ?? '',
        numberOfPeople: input.numberOfPeople,
        companionNames: input.companionNames ?? '',
        paymentScreenshot: [{ url: input.paymentScreenshotUrl }],
        registrationType: 'Member',
        couponApplied: validCoupon ? input.couponCode!.trim().toUpperCase() : '',
        amountPaid,
      },
    });

    // Mark coupon as used
    if (validCoupon) {
      await zite.discountCoupons.update({
        id: validCoupon.id,
        record: {
          status: 'Used',
          usedByName: member.fullName ?? context.user.firstName ?? '',
          usedByEmail: context.user.email,
          usedAt: new Date().toISOString(),
        },
      });
    }

    return { success: true, entryPassId };
  },
});
