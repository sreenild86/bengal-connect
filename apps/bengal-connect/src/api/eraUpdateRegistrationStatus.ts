import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({ id: z.string(), status: z.enum(['Approved', 'Rejected']) }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    const isAdmin = context.user.role === 'Admin' || context.user.role === 'Super Admin';
    const member = await zite.members.findOne({ filters: { email: context.user.email } });
    const roles = (member?.customRole ?? '').split(',').map(s => s.trim().toLowerCase());
    const isERA = roles.some(r => r.includes('era') || r.includes('event'));
    if (!isAdmin && !isERA) throw new ZiteError({ code: 'FORBIDDEN', message: 'Access denied.' });

    await zite.eventRegistrations.update({ id: input.id, record: { status: input.status } });
    return { success: true };
  },
});
