import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  description: 'Admin: create or update a media folder',
  authenticated: true,
  inputSchema: z.object({
    id: z.string().optional(),
    folderName: z.string().min(1).max(200),
    description: z.string().max(1000).optional(),
    eventId: z.string().optional(),
    status: z.enum(['Draft', 'Published']),
    votingEnabled: z.boolean().optional(),
  }),
  outputSchema: z.object({ success: z.boolean(), id: z.string() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    const record: Record<string, unknown> = {
      folderName: input.folderName,
      description: input.description,
      event: input.eventId || undefined,
      status: input.status,
    };
    if (input.votingEnabled !== undefined) record.votingEnabled = input.votingEnabled;
    if (input.id) {
      await zite.mediaFolders.update({ id: input.id, record });
      return { success: true, id: input.id };
    }
    const created = await zite.mediaFolders.create({ record: { ...record, createdAt: new Date().toISOString() } });
    return { success: true, id: created.id };
  },
});
