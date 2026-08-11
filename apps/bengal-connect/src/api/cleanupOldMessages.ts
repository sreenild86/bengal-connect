import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

const CUTOFF_DAYS = 14;

export default createEndpoint({
  description: 'Delete chat messages and mention records older than 14 days',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({ deletedMessages: z.number(), deletedMentions: z.number() }),
  execute: async () => {
    const cutoff = new Date(Date.now() - CUTOFF_DAYS * 24 * 60 * 60 * 1000);

    // Find old chat messages (up to 100 per run to stay within rate limits)
    const { records: oldMessages } = await zite.pageChatMessages.findAll({
      filters: { sentAt: { lt: cutoff } },
      limit: 100,
    });

    let deletedMessages = 0;
    for (const msg of oldMessages) {
      await zite.pageChatMessages.delete({ id: msg.id });
      deletedMessages++;
    }

    // Find old mention records
    const { records: oldMentions } = await zite.chatMentions.findAll({
      filters: { sentAt: { lt: cutoff } },
      limit: 100,
    });

    let deletedMentions = 0;
    for (const mention of oldMentions) {
      await zite.chatMentions.delete({ id: mention.id });
      deletedMentions++;
    }

    return { deletedMessages, deletedMentions };
  },
});
