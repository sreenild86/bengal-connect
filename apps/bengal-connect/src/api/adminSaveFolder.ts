import { z } from 'zod';
import { createEndpoint, MediaFolders, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Admin: create or update a media folder',
  authenticated: true,
  inputSchema: z.object({
    id: z.string().optional(),
    folderName: z.string().min(1).max(200),
    description: z.string().max(1000).optional(),
    eventId: z.string().optional(),
    status: z.enum(['Draft', 'Published']),
  }),
  outputSchema: z.object({ success: z.boolean(), id: z.string() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    const record = {
      folderName: input.folderName,
      description: input.description,
      event: input.eventId || undefined,
      status: input.status,
    };
    if (input.id) {
      await MediaFolders.update({ id: input.id, record });
      return { success: true, id: input.id };
    }
    const created = await MediaFolders.create({ record: { ...record, createdAt: new Date().toISOString() } });
    return { success: true, id: created.id };
  },
});
