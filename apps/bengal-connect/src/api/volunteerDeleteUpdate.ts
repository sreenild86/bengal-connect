import { z } from 'zod';
import { createEndpoint, VolunteerUpdates, Members, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Delete a volunteer update (own only, or admin)',
  authenticated: true,
  inputSchema: z.object({ id: z.string() }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    const isAdminRole = context.user.role === 'Admin' || context.user.role === 'Super Admin';

    if (!isAdminRole) {
      const member = await Members.findOne({ filters: { email: context.user.email } });
      const customRoles = (member?.customRole ?? '').split(',').map(s => s.trim().toLowerCase());
      if (!customRoles.includes('volunteer')) {
        throw new ZiteError({ code: 'FORBIDDEN', message: 'Only Volunteers can delete updates' });
      }
    }

    const existing = await VolunteerUpdates.findOne({ id: input.id });
    if (!existing) throw new ZiteError({ code: 'NOT_FOUND', message: 'Update not found' });
    if (!isAdminRole && existing.postedByEmail !== context.user.email) {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'You can only delete your own updates' });
    }

    await VolunteerUpdates.delete({ id: input.id });
    return { success: true };
  },
});
