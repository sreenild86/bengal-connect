import { z } from 'zod';
import { createEndpoint, MediaFolders, Media, Events } from 'zite-integrations-backend-sdk';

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
});

const folderSchema = z.object({
  id: z.string(),
  folderName: z.string().optional(),
  description: z.string().optional(),
  status: z.string().optional(),
  eventId: z.string().optional(),
  eventTitle: z.string().optional(),
  createdAt: z.string().optional(),
  media: z.array(mediaSchema),
});

export default createEndpoint({
  description: 'Get published media gallery organised by folders (public)',
  inputSchema: z.object({}),
  outputSchema: z.object({
    folders: z.array(folderSchema),
    unfolderedMedia: z.array(mediaSchema),
  }),
  execute: async () => {
    const [foldersRes, mediaRes, eventsRes] = await Promise.all([
      MediaFolders.findAll({ filters: { status: 'Published' } }),
      Media.findAll({ filters: { status: 'Published' } }),
      Events.findAll({}),
    ]);

    const eventsMap = Object.fromEntries(eventsRes.records.map(e => [e.id, e.eventTitle]));

    const folders = foldersRes.records.map(folder => {
      const folderMedia = mediaRes.records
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
        media: folderMedia,
      };
    });

    const unfolderedMedia = mediaRes.records
      .filter(m => !m.folder || (Array.isArray(m.folder) ? m.folder.length === 0 : !m.folder))
      .map(m => ({ ...m, folderId: undefined }));

    return { folders, unfolderedMedia };
  },
});
