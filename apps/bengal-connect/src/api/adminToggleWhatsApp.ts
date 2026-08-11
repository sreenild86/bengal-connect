import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  description: 'Toggle the WhatsApp Member flag on a member record (admin only)',
  authenticated: true,
  inputSchema: z.object({
    id: z.string(),
    whatsAppMember: z.boolean(),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    await zite.members.update({ id: input.id, record: { whatsAppMember: input.whatsAppMember } });
    return { success: true };
  },
});
