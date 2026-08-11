import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  description: 'Get published media from the 2-3 most recent event gallery folders for the animated home album',
  inputSchema: z.object({}),
  outputSchema: z.object({
    items: z.array(z.object({
      id: z.string(),
      title: z.string().optional(),
      caption: z.string().optional(),
      mediaType: z.string().optional(),
      mediaUrl: z.string().optional(),
    })),
  }),
  execute: async () => {
    // Get published folders that are linked to events, sorted by creation date (newest first)
    const { records: folders } = await zite.mediaFolders.findAll({
      filters: { status: 'Published' },
      limit: 100,
    });

    // Keep only folders linked to an event
    const eventFolders = folders
      .filter(f => {
        const eid = Array.isArray(f.event) ? f.event[0] : f.event;
        return !!eid;
      })
      .sort((a, b) => {
        const da = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const db = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return db - da; // newest first
      })
      .slice(0, 3); // top 3 most recent event folders

    if (eventFolders.length === 0) {
      // Fallback: just grab the latest published media
      const { records } = await zite.media.findAll({
        filters: { status: 'Published' },
        limit: 40,
      });
      return {
        items: records.filter(m => m.mediaUrl).map(m => ({
          id: m.id, title: m.title, caption: m.caption,
          mediaType: m.mediaType, mediaUrl: m.mediaUrl,
        })),
      };
    }

    const folderIds = eventFolders.map(f => f.id);

    // Fetch published media from those folders
    const allItems: Array<{ id: string; title?: string; caption?: string; mediaType?: string; mediaUrl?: string }> = [];

    for (const fid of folderIds) {
      const { records } = await zite.media.findAll({
        filters: { status: 'Published', folder: fid },
        limit: 50,
      });
      for (const m of records) {
        if (m.mediaUrl) {
          allItems.push({
            id: m.id, title: m.title, caption: m.caption,
            mediaType: m.mediaType, mediaUrl: m.mediaUrl,
          });
        }
      }
    }

    // If event folders had no media, fall back to general published media
    if (allItems.length === 0) {
      const { records } = await zite.media.findAll({
        filters: { status: 'Published' },
        limit: 40,
      });
      return {
        items: records.filter(m => m.mediaUrl).map(m => ({
          id: m.id, title: m.title, caption: m.caption,
          mediaType: m.mediaType, mediaUrl: m.mediaUrl,
        })),
      };
    }

    return { items: allItems };
  },
});
