import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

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
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    if (input.type === 'media') {
      await zite.media.update({ id: input.id, record: { status: input.status } });
    } else {
      await zite.mediaFolders.update({ id: input.id, record: { status: input.status } });
    }
    return { success: true };
  },
});
