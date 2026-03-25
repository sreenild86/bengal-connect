import { z } from 'zod';
import { createEndpoint, Telemetry, ZiteError } from 'zite-integrations-backend-sdk';

// Pages accessible to all users / non-admin logged-in users
const TRACKED_PAGES: Record<string, string> = {
  '/': 'Home',
  '/events': 'Events',
  '/announcements': 'Announcements',
  '/media': 'Gallery',
  '/stories': 'Stories',
  '/members': 'Member Directory',
  '/profile': 'Profile',
  '/my-submissions': 'My Submissions',
};

function friendlyLabel(page: string): string {
  if (TRACKED_PAGES[page]) return TRACKED_PAGES[page];
  if (page.startsWith('/events/')) return 'Event Detail';
  if (page.startsWith('/forms/')) return 'Form';
  return page;
}

function isTrackedPage(page: string): boolean {
  if (!page) return false;
  if (page.startsWith('/admin')) return false;
  return true;
}

export default createEndpoint({
  description: 'Admin: get telemetry data for public/member pages only',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    records: z.array(z.object({
      id: z.string(),
      eventType: z.string().optional(),
      page: z.string().optional(),
      pageLabel: z.string().optional(),
      referrer: z.string().optional(),
      timestamp: z.string().optional(),
    })),
    totalCount: z.number(),
    pageViews: z.number(),
    uniquePages: z.array(z.object({
      page: z.string(),
      label: z.string(),
      count: z.number(),
    })),
  }),
  execute: async ({ context }) => {
    if (context.user.role !== 'Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });

    const { records: all } = await Telemetry.findAll({ limit: 2000 });

    // Filter to only tracked (non-admin) pages
    const records = all.filter(r => isTrackedPage(r.page ?? ''));

    const pageViews = records.filter(r => r.eventType === 'page_view').length;

    const pageCounts: Record<string, number> = {};
    records.forEach(r => {
      if (r.page) pageCounts[r.page] = (pageCounts[r.page] ?? 0) + 1;
    });

    const uniquePages = Object.entries(pageCounts)
      .map(([page, count]) => ({ page, label: friendlyLabel(page), count }))
      .sort((a, b) => b.count - a.count);

    const recent = records
      .slice()
      .sort((a, b) => new Date(b.timestamp ?? 0).getTime() - new Date(a.timestamp ?? 0).getTime())
      .slice(0, 100)
      .map(r => ({
        id: r.id,
        eventType: r.eventType,
        page: r.page,
        pageLabel: friendlyLabel(r.page ?? ''),
        referrer: r.referrer,
        timestamp: r.timestamp,
      }));

    return { records: recent, totalCount: records.length, pageViews, uniquePages };
  },
});
