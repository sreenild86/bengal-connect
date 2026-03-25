import { z } from 'zod';
import { createEndpoint, DiscountCoupons, ZiteError } from 'zite-integrations-backend-sdk';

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
    const coupon = await DiscountCoupons.findOne({
      filters: { couponCode: input.couponCode.trim().toUpperCase() },
    });

    if (!coupon) {
      return { valid: false, discountAmount: 0, message: 'Invalid coupon code.' };
    }

    if (coupon.status === 'Used') {
      return { valid: false, discountAmount: 0, message: 'This coupon has already been used.' };
    }

    // Coupons expire after 4th August 2026 (end of day IST = 2026-08-04T18:30:00Z)
    const expiryDate = new Date('2026-08-04T18:30:00Z');
    const now = new Date();
    if (now > expiryDate && coupon.status !== 'Active') {
      return { valid: false, discountAmount: 0, message: 'This coupon has expired.' };
    }

    return {
      valid: true,
      discountAmount: coupon.discountAmount ?? 250,
      message: `Coupon applied! ₹${coupon.discountAmount ?? 250} discount.`,
    };
  },
});
