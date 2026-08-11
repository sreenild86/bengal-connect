import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  authenticated: true,
  description: 'Assign an active coupon to a member',
  inputSchema: z.object({
    couponId: z.string(),
    memberName: z.string(),
    memberEmail: z.string(),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    message: z.string(),
  }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Super Admin only' });
    }

    const coupon = await zite.discountCoupons.findOne({ id: input.couponId });
    if (!coupon) {
      throw new ZiteError({ code: 'NOT_FOUND', message: 'Coupon not found' });
    }
    if (coupon.status === 'Used') {
      throw new ZiteError({ code: 'BAD_REQUEST', message: 'This coupon has already been used' });
    }

    await zite.discountCoupons.update({
      id: input.couponId,
      record: {
        assignedToName: input.memberName,
        assignedToEmail: input.memberEmail,
      },
    });

    return {
      success: true,
      message: `Coupon ${coupon.couponCode} assigned to ${input.memberName}`,
    };
  },
});
