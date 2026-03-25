import { z } from 'zod';
import { createEndpoint, MediaFolders, Members, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Allow approved members to create a media folder (auto-published)',
  authenticated: true,
  inputSchema: z.object({
    folderName: z.string().min(1).max(200),
    description: z.string().max(1000).optional(),
  }),
  outputSchema: z.object({ success: z.boolean(), id: z.string() }),
  execute: async ({ input, context }) => {
    const member = await Members.findOne({ filters: { email: context.user.email } });
    if (!member || member.status !== 'Approved') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Only approved members can create folders' });
    }
    const created = await MediaFolders.create({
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
