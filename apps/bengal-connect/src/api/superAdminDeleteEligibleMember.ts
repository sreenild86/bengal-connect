import { z } from 'zod';
import { createEndpoint, CouponEligibleMembers, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  description: 'Delete a coupon eligible member from the list',
  inputSchema: z.object({ id: z.string() }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Super Admin only' });
    }
    await CouponEligibleMembers.delete({ id: input.id });
    return { success: true };
  },
});
