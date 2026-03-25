import { z } from 'zod';
import { createEndpoint, PageChatMessages, ChatMentions, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Admin: delete a page chat message and its associated mention notifications',
  authenticated: true,
  inputSchema: z.object({ messageId: z.string() }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });

    // Fetch the message first so we can match and clean up its mention records
    const message = await PageChatMessages.findOne({ id: input.messageId });

    // Delete the message from DB
    await PageChatMessages.delete({ id: input.messageId });

    // Also delete any ChatMentions that were created by this message
    // Match by senderName + sentAt (exact timestamp from when the message was saved)
    if (message?.senderName && message?.sentAt) {
      const { records: mentions } = await ChatMentions.findAll({
        filters: {
          senderName: message.senderName,
          sentAt: message.sentAt,
        },
        limit: 50,
      });
      for (const mention of mentions) {
        await ChatMentions.delete({ id: mention.id });
      }
    }

    return { success: true };
  },
});
