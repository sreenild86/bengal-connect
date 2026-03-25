import { z } from 'zod';
import { createEndpoint, PageChatMessages, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Admin: delete a page chat message',
  authenticated: true,
  inputSchema: z.object({ messageId: z.string() }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    await PageChatMessages.delete({ id: input.messageId });
    return { success: true };
  },
});
