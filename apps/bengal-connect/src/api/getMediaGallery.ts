import { z } from 'zod';
import { zite } from 'zitejs/db';
import type { MediaRecordType } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

const mediaSchema = z.object({
  id: z.string(),
  title: z.string().optional(),
  caption: z.string().optional(),
  mediaType: z.string().optional(),
  mediaUrl: z.string().optional(),
  status: z.string().optional(),
  uploadedAt: z.string().optional(),
  uploadedBy: z.string().optional(),
  folderId: z.string().optional(),
  visibility: z.string().optional().nullable(),
});

const folderSchema = z.object({
  id: z.string(),
  folderName: z.string().optional(),
  description: z.string().optional(),
  status: z.string().optional(),
  eventId: z.string().optional(),
  eventTitle: z.string().optional(),
  createdAt: z.string().optional(),
  mediaCount: z.number(),
  votingEnabled: z.boolean().optional(),
  media: z.array(mediaSchema),
});

export default createEndpoint({
  description: 'Get published media gallery organised by folders (public). Fetches all published media.',

  inputSchema: z.object({
    folderId: z.string().optional(),
    isLoggedIn: z.boolean().optional(),
  }),
  outputSchema: z.object({
    folders: z.array(folderSchema),
    unfolderedMedia: z.array(mediaSchema),
    hasMoreMedia: z.boolean(),
  }),
  execute: async ({ input }) => {
    const [foldersRes, eventsRes] = await Promise.all([
      zite.mediaFolders.findAll({ filters: { status: 'Published' } }),
      zite.events.findAll({ fields: ['id', 'eventTitle'] }),
    ]);

    const eventsMap = Object.fromEntries(eventsRes.records.map(e => [e.id, e.eventTitle]));

    // Fetch ALL published media by paginating through all pages
    const allMedia: MediaRecordType[] = [];
    let offset = 0;
    let hasMore = true;
    while (hasMore) {
      const mediaFilters: Record<string, unknown> = { status: 'Published' };
      if (input.folderId && input.folderId !== 'all') {
        mediaFilters.folder = input.folderId;
      }
      // Visibility filtering happens after fetch to handle null/undefined as Public
      const page = await zite.media.findAll({
        filters: mediaFilters,
        offset,
        limit: 2000,
      });
      allMedia.push(...page.records);
      hasMore = page.hasMore;
      offset += page.records.length;
    }

    // Filter by visibility: non-logged-in users only see Public (or unset) media
    const visibleMedia = input.isLoggedIn
      ? allMedia
      : allMedia.filter(m => !m.visibility || m.visibility === 'Public');

    const folders = foldersRes.records.map(folder => {
      const folderMedia = visibleMedia
        .filter(m => {
          const fId = Array.isArray(m.folder) ? m.folder[0] : m.folder;
          return fId === folder.id;
        })
        .map(m => ({ ...m, folderId: folder.id, uploadedBy: m.uploadedBy }));

      const eventId = Array.isArray(folder.event) ? folder.event[0] : folder.event;
      return {
        id: folder.id,
        folderName: folder.folderName,
        description: folder.description,
        status: folder.status,
        eventId: eventId ?? undefined,
        eventTitle: eventId ? eventsMap[eventId] : undefined,
        createdAt: folder.createdAt,
        mediaCount: folderMedia.length,
        votingEnabled: (folder as unknown as { votingEnabled?: boolean }).votingEnabled ?? false,
        media: folderMedia,
      };
    });

    const unfolderedMedia = visibleMedia
      .filter(m => !m.folder || (Array.isArray(m.folder) ? m.folder.length === 0 : !m.folder))
      .map(m => ({ ...m, folderId: undefined }));

    return { folders, unfolderedMedia, hasMoreMedia: false };
  },
});
