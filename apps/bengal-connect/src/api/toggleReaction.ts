import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  description: 'Toggle a like or dislike on a story, gallery item, or comment',
  authenticated: true,
  inputSchema: z.object({
    targetType: z.enum(['Story', 'Gallery', 'Comment']),
    targetId: z.string(),
    reaction: z.enum(['Like', 'Dislike']),
  }),
  outputSchema: z.object({
    likes: z.number(),
    dislikes: z.number(),
    userReaction: z.string().nullable(),
  }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    const userId = context.user.id;
    const reactionKey = `${userId}:${input.targetType}:${input.targetId}`;

    const existing = await zite.reactions.findOne({ filters: { reactionKey } });

    if (existing) {
      if (existing.reaction === input.reaction) {
        // Same reaction → toggle off
        await zite.reactions.delete({ id: existing.id });
      } else {
        // Different reaction → switch
        await zite.reactions.update({ id: existing.id, record: { reaction: input.reaction } });
      }
    } else {
      await zite.reactions.create({
        record: {
          reactionKey,
          reaction: input.reaction,
          targetType: input.targetType,
          targetId: input.targetId,
          userId,
          createdAt: new Date().toISOString(),
        },
      });
    }

    const all = await zite.reactions.findAll({
      filters: { targetType: input.targetType, targetId: input.targetId },
      limit: 2000,
    });
    const records = all.records;
    const likes = records.filter(r => r.reaction === 'Like').length;
    const dislikes = records.filter(r => r.reaction === 'Dislike').length;
    const userRecord = records.find(r => r.userId === userId);

    return { likes, dislikes, userReaction: userRecord?.reaction ?? null };
  },
});
