import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  description: 'List visible WhatsApp groups that have a link, plus all group tiers',
  inputSchema: z.object({}),
  outputSchema: z.object({
    groups: z.array(z.object({ joinedAsValue: z.string(), whatsAppLink: z.string() })),
    allTiers: z.array(z.object({ joinedAsValue: z.string(), visible: z.boolean() })),
  }),
  execute: async () => {
    const { records } = await zite.whatsAppGroups.findAll({ limit: 200 });
    return {
      groups: records
        .filter(r => r.visible && r.whatsAppLink && r.joinedAsValue)
        .map(r => ({ joinedAsValue: r.joinedAsValue!, whatsAppLink: r.whatsAppLink! })),
      allTiers: records
        .filter(r => r.joinedAsValue)
        .map(r => ({ joinedAsValue: r.joinedAsValue!.trim(), visible: !!r.visible })),
    };
  },
});
