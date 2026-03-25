import { z } from 'zod';
import { createEndpoint, Reactions, Comments, Users } from 'zite-integrations-backend-sdk';

const reactorSchema = z.object({
  userId: z.string(),
  name: z.string(),
});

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
  authenticated: true,
  inputSchema: z.object({
    targetType: z.enum(['Story', 'Gallery']),
    targetId: z.string(),
    userId: z.string().optional(),
  }),
  outputSchema: z.object({
    likes: z.number(),
    dislikes: z.number(),
    userReaction: z.string().nullable(),
    likedBy: z.array(reactorSchema),
    dislikedBy: z.array(reactorSchema),
    comments: z.array(commentSchema),
  }),
  execute: async ({ input }) => {
    const { targetType, targetId, userId } = input;

    const [targetReactionsResult, commentsResult] = await Promise.all([
      Reactions.findAll({ filters: { targetType, targetId }, limit: 2000 }),
      Comments.findAll({ filters: { targetType, targetId }, limit: 500 }),
    ]);

    const targetReactions = targetReactionsResult.records;
    const likerReactions = targetReactions.filter(r => r.reaction === 'Like');
    const dislikerReactions = targetReactions.filter(r => r.reaction === 'Dislike');
    const likes = likerReactions.length;
    const dislikes = dislikerReactions.length;
    const userReaction = userId
      ? (targetReactions.find(r => r.userId === userId)?.reaction ?? null)
      : null;

    // Look up display names for reactors
    const allUserIds = [...new Set(targetReactions.map(r => r.userId).filter(Boolean))] as string[];
    let userMap: Record<string, string> = {};
    if (allUserIds.length > 0) {
      const usersResult = await Users.findAll({
        filters: { id: { in: allUserIds } },
        limit: 500,
      });
      for (const u of usersResult.records) {
        const name = [u.firstName, u.lastName].filter(Boolean).join(' ').trim() || u.email || 'Member';
        userMap[u.id] = name;
      }
    }

    const likedBy = likerReactions.map(r => ({
      userId: r.userId ?? '',
      name: userMap[r.userId ?? ''] ?? 'Member',
    }));
    const dislikedBy = dislikerReactions.map(r => ({
      userId: r.userId ?? '',
      name: userMap[r.userId ?? ''] ?? 'Member',
    }));

    // Map comments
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

    return { likes, dislikes, userReaction: userReaction ?? null, likedBy, dislikedBy, comments: mappedComments };
  },
});
