import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  description: 'Returns voting-enabled folders with their media and vote counts',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    folders: z.array(z.object({
      id: z.string(),
      folderName: z.string().optional(),
      description: z.string().optional(),
      media: z.array(z.object({
        id: z.string(),
        title: z.string().optional(),
        mediaUrl: z.string().optional(),
        uploadedBy: z.string().optional(),
        uploadedAt: z.string().optional(),
        voteCount: z.number(),
      })),
    })),
    myVotes: z.array(z.object({
      folderId: z.string(),
      mediaId: z.string(),
    })),
    totalVotes: z.number(),
  }),
  execute: async ({ context }) => {
    // Get all voting-enabled published folders
    const { records: allFolders } = await zite.mediaFolders.findAll({
      filters: { votingEnabled: true, status: 'Published' },
      limit: 100,
    });

    if (allFolders.length === 0) {
      return { folders: [], myVotes: [], totalVotes: 0 };
    }

    const folderIds = allFolders.map(f => f.id);

    // Fetch published media for these folders
    const { records: allMedia } = await zite.media.findAll({
      filters: { status: 'Published', folder: { in: folderIds } },
      limit: 2000,
    });

    // Get vote counts via SQL
    const voteSql = await zite.sql({
      query: `SELECT "folder", "media", COUNT(*) as cnt FROM "PhotoVotes" GROUP BY "folder", "media"`,
    });

    const voteMap = new Map<string, number>();
    for (const row of voteSql.rows) {
      const mediaIds = row.media as string[];
      const mid = Array.isArray(mediaIds) ? mediaIds[0] : mediaIds;
      if (mid) voteMap.set(mid as string, Number(row.cnt));
    }

    // Get this user's votes
    const { records: myVoteRecords } = await zite.photoVotes.findAll({
      filters: { voterEmail: context.user.email },
      limit: 200,
    });

    const myVotes = myVoteRecords.map(v => {
      const fid = Array.isArray(v.folder) ? v.folder[0] : v.folder;
      const mid = Array.isArray(v.media) ? v.media[0] : v.media;
      return { folderId: fid ?? '', mediaId: mid ?? '' };
    });

    // Build folder response
    const folders = allFolders.map(folder => {
      const folderMedia = allMedia
        .filter(m => {
          const fId = Array.isArray(m.folder) ? m.folder[0] : m.folder;
          return fId === folder.id;
        })
        .map(m => ({
          id: m.id,
          title: m.title,
          mediaUrl: m.mediaUrl,
          uploadedBy: m.uploadedBy,
          uploadedAt: m.uploadedAt,
          voteCount: voteMap.get(m.id) ?? 0,
        }));

      return {
        id: folder.id,
        folderName: folder.folderName,
        description: folder.description,
        media: folderMedia,
      };
    });

    let totalVotes = 0;
    voteMap.forEach(v => totalVotes += v);

    return { folders, myVotes, totalVotes };
  },
});
