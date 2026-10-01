import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  description: 'List visible WhatsApp groups that have a link',
  inputSchema: z.object({}),
  outputSchema: z.object({
    groups: z.array(z.object({ joinedAsValue: z.string(), whatsAppLink: z.string() })),
  }),
  execute: async () => {
    const { records } = await zite.whatsAppGroups.findAll({ filters: { visible: true }, limit: 200 });
    return {
      groups: records
        .filter(r => r.whatsAppLink && r.joinedAsValue)
        .map(r => ({ joinedAsValue: r.joinedAsValue!, whatsAppLink: r.whatsAppLink! })),
    };
  },
});
