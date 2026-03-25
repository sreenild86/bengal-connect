import { z } from 'zod';
import { createEndpoint, Members, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({ memberId: z.string(), roleNames: z.array(z.string()) }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    const filtered = input.roleNames.filter(r => r.trim());
    const customRole = filtered.length > 0 ? filtered.join(',') : undefined;
    await Members.update({ id: input.memberId, record: { customRole } });
    return { success: true };
  },
});
