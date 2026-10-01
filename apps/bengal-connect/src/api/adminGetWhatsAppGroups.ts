import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  description: 'List all WhatsApp groups (admin only)',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    groups: z.array(z.object({
      id: z.string(),
      groupName: z.string(),
      joinedAsValue: z.string(),
      whatsAppLink: z.string(),
      visible: z.boolean(),
      sortOrder: z.number(),
    })),
  }),
  execute: async ({ context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    const { records } = await zite.whatsAppGroups.findAll({ limit: 200 });
    const groups = records.map(r => ({
      id: r.id,
      groupName: r.groupName ?? '',
      joinedAsValue: r.joinedAsValue ?? '',
      whatsAppLink: r.whatsAppLink ?? '',
      visible: !!r.visible,
      sortOrder: r.sortOrder ?? 0,
    })).sort((a, b) => a.sortOrder - b.sortOrder);
    return { groups };
  },
});
