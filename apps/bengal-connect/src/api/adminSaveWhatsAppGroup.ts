import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  description: 'Create or update a WhatsApp group (admin only)',
  authenticated: true,
  inputSchema: z.object({
    id: z.string().optional(),
    groupName: z.string(),
    joinedAsValue: z.string(),
    whatsAppLink: z.string(),
    visible: z.boolean(),
    sortOrder: z.number(),
  }),
  outputSchema: z.object({ id: z.string() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    const name = input.groupName.trim();
    const joined = input.joinedAsValue.trim();
    const link = input.whatsAppLink.trim();
    if (!name || !joined) throw new ZiteError({ code: 'BAD_REQUEST', message: 'Group name and Joined As value are required' });
    if (input.visible && !link) throw new ZiteError({ code: 'BAD_REQUEST', message: 'A link is required when the group is visible' });
    if (link && !/^https?:\/\//i.test(link)) throw new ZiteError({ code: 'BAD_REQUEST', message: 'Link must start with http:// or https://' });

    const record = { groupName: name, joinedAsValue: joined, whatsAppLink: link || null, visible: input.visible, sortOrder: input.sortOrder };
    if (input.id) {
      await zite.whatsAppGroups.update({ id: input.id, record });
      return { id: input.id };
    }
    const created = await zite.whatsAppGroups.create({ record });
    return { id: created.id };
  },
});
