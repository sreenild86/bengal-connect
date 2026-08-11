import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  description: 'Validate a discount coupon code for event registration',
  inputSchema: z.object({
    couponCode: z.string().min(1),
  }),
  outputSchema: z.object({
    valid: z.boolean(),
    discountAmount: z.number(),
    message: z.string(),
  }),
  execute: async ({ input }) => {
    const coupon = await zite.discountCoupons.findOne({
      filters: { couponCode: input.couponCode.trim().toUpperCase() },
    });

    if (!coupon) {
      return { valid: false, discountAmount: 0, message: 'Invalid coupon code.' };
    }

    if (coupon.status === 'Used') {
      return { valid: false, discountAmount: 0, message: 'This coupon has already been used.' };
    }

    // Check per-coupon validity date (end of day IST = +18:30 UTC)
    const now = new Date();
    if (coupon.validUntil) {
      const expiryDate = new Date(coupon.validUntil + 'T18:30:00Z'); // end of day IST
      if (now > expiryDate) {
        return { valid: false, discountAmount: 0, message: 'This coupon has expired.' };
      }
    } else {
      // Fallback: legacy coupons without validUntil expire 4th Aug 2026
      const legacyExpiry = new Date('2026-08-04T18:30:00Z');
      if (now > legacyExpiry) {
        return { valid: false, discountAmount: 0, message: 'This coupon has expired.' };
      }
    }

    const amt = coupon.discountAmount ?? 150;
    const isFree = amt >= 10000;
    return {
      valid: true,
      discountAmount: amt,
      message: isFree
        ? 'Coupon applied! Entry fee fully waived. 🎉'
        : `Coupon applied! ₹${amt} discount.`,
    };
  },
});
