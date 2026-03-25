import { z } from 'zod';
import { createEndpoint, EventRegistrations, Events, Members, DiscountCoupons, ZiteError } from 'zite-integrations-backend-sdk';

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
    const member = await Members.findOne({ filters: { email: context.user.email, status: 'Approved' } });
    if (!member) throw new ZiteError({ code: 'FORBIDDEN', message: 'Only approved members can register for events.' });

    const event = await Events.findOne({ id: input.eventId });
    if (!event) throw new ZiteError({ code: 'NOT_FOUND', message: 'Event not found.' });
    if (event.status !== 'Published') throw new ZiteError({ code: 'BAD_REQUEST', message: 'Event is not open for registration.' });

    // Check existing (allow re-registration if rejected)
    const { records: existing } = await EventRegistrations.findAll({
      filters: { email: context.user.email, event: input.eventId },
      limit: 10,
    });
    const prev = existing[0];
    if (prev) {
      if (prev.status === 'Rejected') {
        await EventRegistrations.delete({ id: prev.id });
      } else {
        throw new ZiteError({ code: 'CONFLICT', message: 'You have already registered for this event.' });
      }
    }

    // Check max attendees
    if (event.maxAttendees && event.maxAttendees > 0) {
      const { records: all } = await EventRegistrations.findAll({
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
      const coupon = await DiscountCoupons.findOne({ filters: { couponCode: code } });
      if (!coupon) throw new ZiteError({ code: 'BAD_REQUEST', message: 'Invalid coupon code.' });
      if (coupon.status === 'Used') throw new ZiteError({ code: 'BAD_REQUEST', message: 'This coupon has already been used.' });
      // Check if this email already used any coupon
      const { records: usedByEmail } = await DiscountCoupons.findAll({
        filters: { usedByEmail: context.user.email, status: 'Used' },
        limit: 1,
      });
      if (usedByEmail.length > 0) throw new ZiteError({ code: 'BAD_REQUEST', message: 'You have already used a discount coupon for this event.' });
      validCoupon = coupon;
    }

    const entryPassId = `EVT-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

    await EventRegistrations.create({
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
      },
    });

    // Mark coupon as used
    if (validCoupon) {
      await DiscountCoupons.update({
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
