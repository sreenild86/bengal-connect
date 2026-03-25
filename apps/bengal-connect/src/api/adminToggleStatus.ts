import { z } from 'zod';
import { createEndpoint, Media, MediaFolders, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Admin: toggle publish status of a media item or folder',
  authenticated: true,
  inputSchema: z.object({
    id: z.string(),
    type: z.enum(['media', 'folder']),
    status: z.enum(['Draft', 'Published']),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    if (input.type === 'media') {
      await Media.update({ id: input.id, record: { status: input.status } });
    } else {
      await MediaFolders.update({ id: input.id, record: { status: input.status } });
    }
    return { success: true };
  },
});
