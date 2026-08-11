import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  description: 'Add a comment to a story or gallery item',
  authenticated: true,
  inputSchema: z.object({
    targetType: z.enum(['Story', 'Gallery']),
    targetId: z.string(),
    content: z.string().min(1).max(1000),
  }),
  outputSchema: z.object({
    id: z.string(),
    content: z.string(),
    authorName: z.string(),
    authorId: z.string(),
    createdAt: z.string(),
    likes: z.number(),
    dislikes: z.number(),
    userReaction: z.null(),
  }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    const { id: userId, email } = context.user;

    // Try to get the member's full name
    const member = await zite.members.findOne({ filters: { email } });
    const authorName =
      member?.fullName ||
      (context.user.firstName
        ? `${context.user.firstName} ${context.user.lastName ?? ''}`.trim()
        : email);

    const createdAt = new Date().toISOString();
    const comment = await zite.comments.create({
      record: {
        content: input.content.trim(),
        targetType: input.targetType,
        targetId: input.targetId,
        authorId: userId,
        authorName,
        createdAt,
      },
    });

    return {
      id: comment.id,
      content: comment.content ?? '',
      authorName: comment.authorName ?? authorName,
      authorId: comment.authorId ?? userId,
      createdAt: comment.createdAt ?? createdAt,
      likes: 0,
      dislikes: 0,
      userReaction: null,
    };
  },
});
