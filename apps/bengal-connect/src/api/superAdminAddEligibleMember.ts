import { z } from 'zod';
import { createEndpoint, CouponEligibleMembers, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  description: 'Add a member manually to the coupon eligible list',
  inputSchema: z.object({
    name: z.string().min(1),
    email: z.string().optional(),
    phone: z.string().optional(),
    category: z.enum(['Player', 'Event Performer', 'Normal Member']),
    eventOrTournament: z.string().optional(),
  }),
  outputSchema: z.object({ success: z.boolean(), message: z.string() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Super Admin only' });
    }

    // Check duplicate by email if provided
    if (input.email) {
      const existing = await CouponEligibleMembers.findOne({ filters: { email: input.email } });
      if (existing) {
        return { success: false, message: `${input.email} is already in the eligible list.` };
      }
    }

    await CouponEligibleMembers.create({
      record: {
        name: input.name,
        email: input.email ?? '',
        phone: input.phone ?? '',
        category: input.category,
        source: 'Manual',
        eventOrTournament: input.eventOrTournament ?? '',
      },
    });

    return { success: true, message: `${input.name} added as ${input.category}.` };
  },
});
