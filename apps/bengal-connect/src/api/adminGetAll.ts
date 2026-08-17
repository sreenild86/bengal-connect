import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

const eventSchema = z.object({
  id: z.string(), eventTitle: z.string().optional(), description: z.string().optional(),
  location: z.string().optional(), eventDate: z.string().optional(), status: z.string().optional(),
  coverImageUrl: z.string().optional(), maxAttendees: z.number().optional(), createdAt: z.string().optional(),
  registrationFormId: z.string().optional(), visibility: z.string().optional(), allowedRoles: z.string().optional(),
  soldOut: z.boolean().optional(),
  eventMode: z.string().optional(),
});
const announcementSchema = z.object({
  id: z.string(), title: z.string().optional(), content: z.string().optional(),
  category: z.string().optional(), location: z.string().optional(),
  eventDate: z.string().optional(), status: z.string().optional(), createdAt: z.string().optional(),
});
const mediaSchema = z.object({
  id: z.string(), title: z.string().optional(), caption: z.string().optional(),
  mediaType: z.string().optional(), mediaUrl: z.string().optional(),
  status: z.string().optional(), uploadedAt: z.string().optional(),
});

export default createEndpoint({
  description: 'Admin: get all events, announcements, media',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    events: z.array(eventSchema),
    announcements: z.array(announcementSchema),
    media: z.array(mediaSchema),
  }),
  execute: async ({ context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    const [eventsRes, announcementsRes, mediaRes] = await Promise.all([
      zite.events.findAll({}),
      zite.announcements.findAll({}),
      zite.media.findAll({}),
    ]);
    return {
      events: eventsRes.records.map(e => ({ ...e, visibility: (e as any).visibility ?? 'Public' })),
      announcements: announcementsRes.records,
      media: mediaRes.records,
    };
  },
});
