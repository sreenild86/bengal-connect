import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

const itemSchema = z.object({
  id: z.string(),
  title: z.string().optional(),
  caption: z.string().optional(),
  mediaType: z.string().optional(),
  mediaUrl: z.string().optional(),
});

const groupSchema = z.object({
  folderName: z.string(),
  eventTitle: z.string().optional(),
  items: z.array(itemSchema),
});

export default createEndpoint({
  description: 'Get published media grouped by event folder for the animated home album',
  inputSchema: z.object({}),
  outputSchema: z.object({
    groups: z.array(groupSchema),
  }),
  execute: async () => {
    const [foldersRes, eventsRes] = await Promise.all([
      zite.mediaFolders.findAll({ filters: { status: 'Published' }, limit: 100 }),
      zite.events.findAll({ fields: ['id', 'eventTitle'], limit: 500 }),
    ]);

    const eventsMap = Object.fromEntries(eventsRes.records.map(e => [e.id, e.eventTitle]));

    // Keep only folders linked to an event, newest first
    const eventFolders = foldersRes.records
      .filter(f => {
        const eid = Array.isArray(f.event) ? f.event[0] : f.event;
        return !!eid;
      })
      .sort((a, b) => {
        const da = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const db = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return db - da;
      })
      .slice(0, 3);

    if (eventFolders.length === 0) {
      // Fallback: general published media as one group
      const { records } = await zite.media.findAll({
        filters: { status: 'Published' },
        limit: 40,
      });
      return {
        groups: [{
          folderName: 'Gallery',
          items: records.filter(m => m.mediaUrl).map(m => ({
            id: m.id, title: m.title, caption: m.caption,
            mediaType: m.mediaType, mediaUrl: m.mediaUrl,
          })),
        }],
      };
    }

    const groups: Array<{ folderName: string; eventTitle?: string; items: Array<{ id: string; title?: string; caption?: string; mediaType?: string; mediaUrl?: string }> }> = [];

    for (const folder of eventFolders) {
      const { records } = await zite.media.findAll({
        filters: { status: 'Published', folder: folder.id },
        limit: 50,
      });
      const items = records.filter(m => m.mediaUrl).map(m => ({
        id: m.id, title: m.title, caption: m.caption,
        mediaType: m.mediaType, mediaUrl: m.mediaUrl,
      }));
      if (items.length === 0) continue;

      const eid = Array.isArray(folder.event) ? folder.event[0] : folder.event;
      groups.push({
        folderName: folder.folderName ?? 'Gallery',
        eventTitle: eid ? eventsMap[eid] : undefined,
        items,
      });
    }

    if (groups.length === 0) {
      const { records } = await zite.media.findAll({
        filters: { status: 'Published' },
        limit: 40,
      });
      return {
        groups: [{
          folderName: 'Gallery',
          items: records.filter(m => m.mediaUrl).map(m => ({
            id: m.id, title: m.title, caption: m.caption,
            mediaType: m.mediaType, mediaUrl: m.mediaUrl,
          })),
        }],
      };
    }

    return { groups };
  },
});
