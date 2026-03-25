import { z } from 'zod';
import { createEndpoint, Stories, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Update a story submitted by the current user (only Pending stories can be edited)',
  authenticated: true,
  inputSchema: z.object({
    id: z.string(),
    title: z.string(),
    content: z.string(),
    category: z.string().optional(),
    imageUrls: z.array(z.string()).optional(),
    anonymous: z.boolean().optional(),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    const story = await Stories.findOne({ id: input.id });
    if (!story) throw new ZiteError({ code: 'NOT_FOUND', message: 'Story not found.' });
    if (story.authorUserId !== context.user.id) throw new ZiteError({ code: 'FORBIDDEN', message: 'You can only edit your own stories.' });
    if (story.status !== 'Pending') throw new ZiteError({ code: 'BAD_REQUEST', message: 'Only pending stories can be edited.' });

    await Stories.update({
      id: input.id,
      record: {
        title: input.title.trim(),
        content: input.content.trim(),
        category: input.category,
        imageUrLs: input.imageUrls && input.imageUrls.length > 0
          ? JSON.stringify(input.imageUrls)
          : undefined,
        anonymous: input.anonymous ?? false,
        submittedAt: new Date().toISOString(),
      },
    });
    return { success: true };
  },
});
