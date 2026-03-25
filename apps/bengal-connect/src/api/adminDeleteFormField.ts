import { z } from 'zod';
import { createEndpoint, FormFields, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Delete a form field (non-core only)',
  authenticated: true,
  inputSchema: z.object({ id: z.string() }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    const field = await FormFields.findOne({ id: input.id });
    if (field?.isCore) throw new Error('Cannot delete core fields');
    await FormFields.delete({ id: input.id });
    return { success: true };
  },
});
