import { z } from 'zod';
import { createEndpoint, Members, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  description: 'Add or remove special tags from a BBB member',
  inputSchema: z.object({
    memberId: z.string(),
    tags: z.array(z.string()), // the full new set of tags
  }),
  outputSchema: z.object({ success: z.boolean(), message: z.string() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Super Admin only' });
    }

    const member = await Members.findOne({ id: input.memberId, fields: ['fullName'] });
    if (!member) {
      throw new ZiteError({ code: 'NOT_FOUND', message: 'Member not found' });
    }

    await Members.update({
      id: input.memberId,
      record: { specialTags: input.tags as any },
    });

    const tagStr = input.tags.length > 0 ? input.tags.join(', ') : 'none';
    return {
      success: true,
      message: `${member.fullName}'s tags updated to: ${tagStr}`,
    };
  },
});
