import { z } from 'zod';
import { createEndpoint, MediaFolders, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Admin: delete a media folder',
  authenticated: true,
  inputSchema: z.object({ id: z.string() }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    await MediaFolders.delete({ id: input.id });
    return { success: true };
  },
});
