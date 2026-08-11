import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  description: 'Track when a volunteer views a member phone number',
  authenticated: true,
  inputSchema: z.object({
    memberName: z.string(),
    memberPhone: z.string(),
    zone: z.string(),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    const actorName = [context.user.firstName, context.user.lastName].filter(Boolean).join(' ') || context.user.email;

    // Determine actor role
    let actorRole = context.user.role ?? 'Member';
    if (actorRole === 'Member') {
      const member = await zite.members.findOne({ filters: { email: context.user.email }, fields: ['customRole'] });
      if (member?.customRole) actorRole = member.customRole;
    }

    await zite.adminActivityLog.create({
      record: {
        action: 'Viewed Phone Number',
        actorName,
        actorEmail: context.user.email,
        actorRole,
        targetType: 'Member',
        targetName: input.memberName,
        details: `Viewed phone number of ${input.memberName} in zone ${input.zone}`,
        performedAt: new Date().toISOString(),
      },
    });

    return { success: true };
  },
});
