import { z } from 'zod';
import { createEndpoint, Reactions, Comments } from 'zite-integrations-backend-sdk';

const commentSchema = z.object({
  id: z.string(),
  content: z.string(),
  authorName: z.string(),
  authorId: z.string(),
  createdAt: z.string(),
  likes: z.number(),
  dislikes: z.number(),
  userReaction: z.string().nullable(),
});

export default createEndpoint({
  description: 'Get likes, dislikes, and comments for a story or gallery item',
  inputSchema: z.object({
    targetType: z.enum(['Story', 'Gallery']),
    targetId: z.string(),
    userId: z.string().optional(),
  }),
  outputSchema: z.object({
    likes: z.number(),
    dislikes: z.number(),
    userReaction: z.string().nullable(),
    comments: z.array(commentSchema),
  }),
  execute: async ({ input }) => {
    const { targetType, targetId, userId } = input;

    const [targetReactionsResult, commentsResult] = await Promise.all([
      Reactions.findAll({ filters: { targetType, targetId }, limit: 2000 }),
      Comments.findAll({ filters: { targetType, targetId }, limit: 500 }),
    ]);

    const targetReactions = targetReactionsResult.records;
    const likes = targetReactions.filter(r => r.reaction === 'Like').length;
    const dislikes = targetReactions.filter(r => r.reaction === 'Dislike').length;
    const userReaction = userId
      ? (targetReactions.find(r => r.userId === userId)?.reaction ?? null)
      : null;

    const comments = commentsResult.records.sort(
      (a, b) => new Date(a.createdAt ?? 0).getTime() - new Date(b.createdAt ?? 0).getTime()
    );

    let commentReactions: typeof targetReactions = [];
    if (comments.length > 0) {
      const commentIds = comments.map(c => c.id);
      const res = await Reactions.findAll({
        filters: { targetType: 'Comment', targetId: { in: commentIds } },
        limit: 2000,
      });
      commentReactions = res.records;
    }

    const mappedComments = comments.map(c => {
      const cReactions = commentReactions.filter(r => r.targetId === c.id);
      return {
        id: c.id,
        content: c.content ?? '',
        authorName: c.authorName ?? 'Anonymous',
        authorId: c.authorId ?? '',
        createdAt: c.createdAt ?? '',
        likes: cReactions.filter(r => r.reaction === 'Like').length,
        dislikes: cReactions.filter(r => r.reaction === 'Dislike').length,
        userReaction: userId
          ? (cReactions.find(r => r.userId === userId)?.reaction ?? null)
          : null,
      };
    });

    return { likes, dislikes, userReaction: userReaction ?? null, comments: mappedComments };
  },
});
