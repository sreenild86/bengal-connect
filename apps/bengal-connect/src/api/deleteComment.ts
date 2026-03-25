import { z } from 'zod';
import { createEndpoint, Comments, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Delete a comment (own comments only, admins can delete any)',
  authenticated: true,
  inputSchema: z.object({ commentId: z.string() }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    const comment = await Comments.findOne({ id: input.commentId });
    if (!comment) throw new ZiteError({ code: 'NOT_FOUND', message: 'Comment not found' });
    if (comment.authorId !== context.user.id && context.user.role !== 'Admin' && context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'You can only delete your own comments' });
    }
    await Comments.delete({ id: input.commentId });
    return { success: true };
  },
});
