import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  description: 'Delete a comment (own comments only, admins can delete any)',
  authenticated: true,
  inputSchema: z.object({ commentId: z.string() }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    const comment = await zite.comments.findOne({ id: input.commentId });
    if (!comment) throw new ZiteError({ code: 'NOT_FOUND', message: 'Comment not found' });
    if (comment.authorId !== context.user.id && context.user.role !== 'Admin' && context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'You can only delete your own comments' });
    }
    await zite.comments.delete({ id: input.commentId });
    return { success: true };
  },
});
