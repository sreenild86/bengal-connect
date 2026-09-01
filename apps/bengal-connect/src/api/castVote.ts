import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  description: 'Cast or change a vote for a photo in a voting-enabled folder',
  authenticated: true,
  inputSchema: z.object({
    mediaId: z.string(),
    folderId: z.string(),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    // Verify user is an approved member
    const { records: members } = await zite.members.findAll({
      filters: { email: context.user.email, status: 'Approved' },
      limit: 1,
    });
    if (members.length === 0) {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Only approved members can vote' });
    }

    // Verify folder is voting-enabled
    const folder = await zite.mediaFolders.findOne({ id: input.folderId });
    if (!folder || !(folder as unknown as { votingEnabled?: boolean }).votingEnabled) {
      throw new ZiteError({ code: 'BAD_REQUEST', message: 'Voting is not enabled for this folder' });
    }

    // Verify media belongs to this folder
    const media = await zite.media.findOne({ id: input.mediaId });
    if (!media) throw new ZiteError({ code: 'NOT_FOUND', message: 'Photo not found' });
    const mediaFolderId = Array.isArray(media.folder) ? media.folder[0] : media.folder;
    if (mediaFolderId !== input.folderId) {
      throw new ZiteError({ code: 'BAD_REQUEST', message: 'Photo does not belong to this folder' });
    }

    // Check if user already voted in this folder — delete old vote if so
    const { records: existing } = await zite.photoVotes.findAll({
      filters: { voterEmail: context.user.email, folder: input.folderId },
      limit: 1,
    });

    if (existing.length > 0) {
      // If voting for same photo, no-op
      const existingMediaId = Array.isArray(existing[0].media) ? existing[0].media[0] : existing[0].media;
      if (existingMediaId === input.mediaId) {
        return { success: true };
      }
      await zite.photoVotes.delete({ id: existing[0].id });
    }

    // Create new vote
    await zite.photoVotes.create({
      record: {
        media: input.mediaId,
        folder: input.folderId,
        voterEmail: context.user.email,
        voterName: context.user.firstName
          ? `${context.user.firstName} ${context.user.lastName ?? ''}`.trim()
          : context.user.email,
      },
    });

    return { success: true };
  },
});
