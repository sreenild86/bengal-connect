import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  description: 'Register a guest (non-logged-in) user for an event',
  inputSchema: z.object({
    eventId: z.string(),
    fullName: z.string().min(1),
    phone: z.string().min(6),
    paymentScreenshotUrl: z.string(),
    numberOfPeople: z.number().int().min(1).max(20),
    companionNames: z.string().optional(),
    couponCode: z.string().optional(),
  }),
  outputSchema: z.object({ success: z.boolean(), entryPassId: z.string() }),
  execute: async ({ input }) => {
    const event = await zite.events.findOne({ id: input.eventId });
    if (!event) throw new ZiteError({ code: 'NOT_FOUND', message: 'Event not found.' });
    if (event.status !== 'Published' && event.status !== 'Upcoming') throw new ZiteError({ code: 'BAD_REQUEST', message: 'Event is not open for registration.' });

    // Block guest registration for sold-out events
    if ((event as any).soldOut) {
      throw new ZiteError({ code: 'BAD_REQUEST', message: 'This event is sold out.' });
    }

    // Check if phone already registered for this event
    const { records: existing } = await zite.eventRegistrations.findAll({
      filters: { phone: input.phone, event: input.eventId },
      limit: 10,
    });
    const prev = existing[0];
    if (prev) {
      if (prev.status === 'Rejected') {
        await zite.eventRegistrations.delete({ id: prev.id });
      } else {
        throw new ZiteError({ code: 'CONFLICT', message: 'This phone number is already registered for this event.' });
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

    // Determine registration type: check if phone belongs to an approved BBB member
    const member = await zite.members.findOne({ filters: { phone: input.phone, status: 'Approved' } });
    const registrationType = member ? 'Member' : 'Guest';

    // Validate coupon
    let validCoupon: any = null;
    let amountPaid = 849 * input.numberOfPeople;
    if (input.couponCode) {
      const code = input.couponCode.trim().toUpperCase();
      const coupon = await zite.discountCoupons.findOne({ filters: { couponCode: code } });
      if (!coupon) throw new ZiteError({ code: 'BAD_REQUEST', message: 'Invalid coupon code.' });
      if (coupon.status === 'Used') throw new ZiteError({ code: 'BAD_REQUEST', message: 'This coupon has already been used.' });
      validCoupon = coupon;
      amountPaid = (849 * input.numberOfPeople) - (coupon.discountAmount ?? 250);
    }

    const entryPassId = `EVT-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

    await zite.eventRegistrations.create({
      record: {
        fullName: input.fullName,
        email: member?.email ?? '',
        phone: input.phone,
        event: input.eventId,
        registeredAt: new Date().toISOString(),
        status: 'Pending',
        entryPassId,
        numberOfPeople: input.numberOfPeople,
        companionNames: input.companionNames ?? '',
        paymentScreenshot: [{ url: input.paymentScreenshotUrl }],
        registrationType,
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
          usedByName: input.fullName,
          usedByEmail: member?.email ?? '',
          usedAt: new Date().toISOString(),
        },
      });
    }

    return { success: true, entryPassId };
  },
});
