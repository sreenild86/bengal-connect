import { z } from 'zod';
import { createEndpoint, AdminActivityLog, Members } from 'zite-integrations-backend-sdk';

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
    const actorName = [context.user.firstName, context.user.lastName].filter(Boolean).join(' ') || context.user.email;

    // Determine actor role
    let actorRole = context.user.role ?? 'Member';
    if (actorRole === 'Member') {
      const member = await Members.findOne({ filters: { email: context.user.email }, fields: ['customRole'] });
      if (member?.customRole) actorRole = member.customRole;
    }

    await AdminActivityLog.create({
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
