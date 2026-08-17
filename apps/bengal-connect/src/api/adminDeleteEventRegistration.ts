import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  description: 'Admin: delete an event registration',
  authenticated: true,
  inputSchema: z.object({ id: z.string() }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Only admins can delete registrations.' });
    }

    const reg = await zite.eventRegistrations.findOne({ id: input.id });
    if (!reg) throw new ZiteError({ code: 'NOT_FOUND', message: 'Registration not found.' });

    await zite.eventRegistrations.delete({ id: input.id });

    await zite.adminActivityLog.create({
      record: {
        action: 'Deleted Event Registration',
        details: `Removed registration for ${reg.fullName ?? 'Unknown'} (${reg.email ?? ''})`,
        actorEmail: context.user.email,
        actorName: context.user.firstName ?? context.user.email,
        actorRole: context.user.role ?? '',
        targetType: 'Event Registration',
        targetName: reg.fullName ?? 'Unknown',
        performedAt: new Date().toISOString(),
      },
    });

    return { success: true };
  },
});
