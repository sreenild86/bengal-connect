import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  description: 'Delete the current user\'s account — marks the member as Deleted and clears their role in Users table',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ context }) => {
    await enrichCurrentUser(context);
    // Double-check from DB to prevent stale-token bypass
    const callerUser = await zite.users.findOne({ id: context.user.id });
    if (callerUser?.role === 'Super Admin' || callerUser?.role === 'Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Admin accounts cannot be deleted this way.' });
    }
    if (context.user.role === 'Admin' || context.user.role === 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Admin accounts cannot be deleted this way.' });
    }

    // Mark member record as Deleted
    const member = await zite.members.findOne({ filters: { email: context.user.email } });
    if (member) {
      await zite.members.update({ id: member.id, record: { status: 'Deleted' } });
    }

    // Clear the role in Users table so the user loses member access
    await zite.users.update({ id: context.user.id, record: { role: '' } });

    return { success: true };
  },
});
