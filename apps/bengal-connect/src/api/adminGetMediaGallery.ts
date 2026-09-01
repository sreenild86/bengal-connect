import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

const mediaSchema = z.object({
  id: z.string(),
  title: z.string().optional(),
  caption: z.string().optional(),
  mediaType: z.string().optional(),
  mediaUrl: z.string().optional(),
  status: z.string().optional(),
  uploadedAt: z.string().optional(),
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
  votingEnabled: z.boolean().optional(),
  media: z.array(mediaSchema),
});

export default createEndpoint({
  description: 'Admin: get all media organised by folders including drafts',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    folders: z.array(folderSchema),
    unfolderedMedia: z.array(mediaSchema),
    allEvents: z.array(z.object({ id: z.string(), eventTitle: z.string().optional() })),
  }),
  execute: async ({ context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });

    const [foldersRes, eventsRes] = await Promise.all([
      zite.mediaFolders.findAll({}),
      zite.events.findAll({}),
    ]);

    // Paginate through all media records
    const allMediaRecords: Awaited<ReturnType<typeof zite.media.findAll>>['records'] = [];
    let offset = 0;
    let hasMore = true;
    while (hasMore) {
      const page = await zite.media.findAll({ offset, limit: 2000 });
      allMediaRecords.push(...page.records);
      hasMore = page.hasMore;
      offset += page.records.length;
    }
    const mediaRes = { records: allMediaRecords };

    const eventsMap = Object.fromEntries(eventsRes.records.map(e => [e.id, e.eventTitle]));

    const folders = foldersRes.records.map(folder => {
      const folderMedia = mediaRes.records
        .filter(m => {
          const fId = Array.isArray(m.folder) ? m.folder[0] : m.folder;
          return fId === folder.id;
        })
        .map(m => ({ ...m, folderId: folder.id }));
      const eventId = Array.isArray(folder.event) ? folder.event[0] : folder.event;
      return {
        id: folder.id,
        folderName: folder.folderName,
        description: folder.description,
        status: folder.status,
        eventId: eventId ?? undefined,
        eventTitle: eventId ? eventsMap[eventId] : undefined,
        createdAt: folder.createdAt,
        votingEnabled: (folder as unknown as { votingEnabled?: boolean }).votingEnabled ?? false,
        media: folderMedia,
      };
    });

    const unfolderedMedia = mediaRes.records
      .filter(m => !m.folder || (Array.isArray(m.folder) ? m.folder.length === 0 : !m.folder))
      .map(m => ({ ...m, folderId: undefined }));

    return {
      folders,
      unfolderedMedia,
      allEvents: eventsRes.records.map(e => ({ id: e.id, eventTitle: e.eventTitle })),
    };
  },
});
