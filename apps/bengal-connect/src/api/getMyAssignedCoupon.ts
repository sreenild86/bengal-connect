import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  authenticated: true,
  description: 'Get any active coupon assigned to the logged-in member',
  inputSchema: z.object({}),
  outputSchema: z.object({
    found: z.boolean(),
    couponCode: z.string(),
    discountAmount: z.number(),
    message: z.string(),
  }),
  execute: async ({ context }) => {
    await enrichCurrentUser(context);
    const { records } = await zite.discountCoupons.findAll({
      filters: {
        assignedToEmail: context.user.email,
        status: 'Active',
      },
      limit: 1,
    });

    if (!records || records.length === 0) {
      return { found: false, couponCode: '', discountAmount: 0, message: '' };
    }

    const coupon = records[0];

    // Check expiry
    const now = new Date();
    if (coupon.validUntil) {
      const expiryDate = new Date(coupon.validUntil + 'T18:30:00Z');
      if (now > expiryDate) {
        return { found: false, couponCode: '', discountAmount: 0, message: '' };
      }
    }

    const amt = coupon.discountAmount ?? 150;
    const isFree = amt >= 10000;

    return {
      found: true,
      couponCode: coupon.couponCode ?? '',
      discountAmount: amt,
      message: isFree
        ? '🎉 You have a FREE entry coupon assigned to you!'
        : `🎟️ You have a ₹${amt} discount coupon assigned to you!`,
    };
  },
});
