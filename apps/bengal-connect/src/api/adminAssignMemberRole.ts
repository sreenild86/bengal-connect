import { z } from 'zod';
import { createEndpoint, Members, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({ memberId: z.string(), roleNames: z.array(z.string()) }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    const filtered = input.roleNames.filter(r => r.trim());
    // Use empty string (not undefined) so the DB field is actually cleared when all roles are removed
    const customRole = filtered.join(',');
    await Members.update({ id: input.memberId, record: { customRole } });
    return { success: true };
  },
});
