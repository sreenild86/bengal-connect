import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  description: 'Allow approved members to create a media folder (auto-published)',
  authenticated: true,
  inputSchema: z.object({
    folderName: z.string().min(1).max(200),
    description: z.string().max(1000).optional(),
  }),
  outputSchema: z.object({ success: z.boolean(), id: z.string() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    const member = await zite.members.findOne({ filters: { email: context.user.email } });
    if (!member || member.status !== 'Approved') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Only approved members can create folders' });
    }
    const created = await zite.mediaFolders.create({
      record: {
        folderName: input.folderName,
        description: input.description,
        status: 'Published',
        createdAt: new Date().toISOString(),
      },
    });
    return { success: true, id: created.id };
  },
});
