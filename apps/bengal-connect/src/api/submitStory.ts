import { z } from 'zod';
import { createEndpoint, Stories, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Submit a new community story — enters Pending moderation queue',
  authenticated: true,
  inputSchema: z.object({
    title: z.string(),
    content: z.string(),
    category: z.string().optional(),
    imageUrls: z.array(z.string()).optional(),
    anonymous: z.boolean().optional(),
  }),
  outputSchema: z.object({ success: z.boolean(), id: z.string() }),
  execute: async ({ input, context }) => {
    if (!input.title?.trim()) throw new ZiteError({ code: 'BAD_REQUEST', message: 'Title is required.' });
    if (!input.content?.trim()) throw new ZiteError({ code: 'BAD_REQUEST', message: 'Story content is required.' });

    const record = await Stories.create({
      record: {
        title: input.title.trim(),
        content: input.content.trim(),
        category: input.category,
        imageUrLs: input.imageUrls && input.imageUrls.length > 0
          ? JSON.stringify(input.imageUrls)
          : undefined,
        authorName: [context.user.firstName, context.user.lastName].filter(Boolean).join(' ') || context.user.email,
        authorEmail: context.user.email,
        authorUserId: context.user.id,
        anonymous: input.anonymous ?? false,
        status: 'Pending',
        submittedAt: new Date().toISOString(),
      },
    });
    return { success: true, id: record.id };
  },
});
