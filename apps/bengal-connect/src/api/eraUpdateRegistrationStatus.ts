import { z } from 'zod';
import { createEndpoint, EventRegistrations, Members, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({ id: z.string(), status: z.enum(['Approved', 'Rejected']) }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    const isAdmin = context.user.role === 'Admin' || context.user.role === 'Super Admin';
    const member = await Members.findOne({ filters: { email: context.user.email } });
    const roles = (member?.customRole ?? '').split(',').map(s => s.trim().toLowerCase());
    const isERA = roles.some(r => r.includes('era') || r.includes('event'));
    if (!isAdmin && !isERA) throw new ZiteError({ code: 'FORBIDDEN', message: 'Access denied.' });

    await EventRegistrations.update({ id: input.id, record: { status: input.status } });
    return { success: true };
  },
});
