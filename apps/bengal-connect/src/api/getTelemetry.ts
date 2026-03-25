import { z } from 'zod';
import { createEndpoint, Telemetry, ZiteError } from 'zite-integrations-backend-sdk';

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

function parseBrowser(ua: string): string {
  if (!ua) return 'Unknown';
  if (/Edg\//i.test(ua)) return 'Edge';
  if (/OPR\//i.test(ua) || /Opera/i.test(ua)) return 'Opera';
  if (/SamsungBrowser/i.test(ua)) return 'Samsung';
  if (/Chrome/i.test(ua) && !/Chromium/i.test(ua)) return 'Chrome';
  if (/Firefox/i.test(ua)) return 'Firefox';
  if (/Safari/i.test(ua) && !/Chrome/i.test(ua)) return 'Safari';
  if (/MSIE|Trident/i.test(ua)) return 'IE';
  return 'Other';
}

function parseDevice(ua: string): string {
  if (!ua) return 'Unknown';
  if (/iPad/i.test(ua)) return 'Tablet';
  if (/Tablet|tablet/i.test(ua)) return 'Tablet';
  if (/Mobile|Android|iPhone|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua)) return 'Mobile';
  return 'Desktop';
}

function parseOS(ua: string): string {
  if (!ua) return 'Unknown';
  if (/Windows NT/i.test(ua)) return 'Windows';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS';
  if (/Macintosh|Mac OS X/i.test(ua)) return 'macOS';
  if (/Android/i.test(ua)) return 'Android';
  if (/Linux/i.test(ua)) return 'Linux';
  return 'Other';
}

function parseReferrer(ref: string): string {
  if (!ref) return 'Direct';
  try {
    const url = new URL(ref);
    const host = url.hostname.replace(/^www\./, '');
    if (host.includes('google')) return 'Google';
    if (host.includes('facebook') || host.includes('fb.com')) return 'Facebook';
    if (host.includes('instagram')) return 'Instagram';
    if (host.includes('twitter') || host.includes('t.co') || host.includes('x.com')) return 'Twitter/X';
    if (host.includes('whatsapp')) return 'WhatsApp';
    if (host.includes('linkedin')) return 'LinkedIn';
    if (host.includes('youtube')) return 'YouTube';
    return host || 'Direct';
  } catch { return 'Direct'; }
}

function countMap(items: string[]): { label: string; count: number }[] {
  const map: Record<string, number> = {};
  for (const i of items) map[i] = (map[i] ?? 0) + 1;
  return Object.entries(map)
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count);
}

export default createEndpoint({
  description: 'Admin: get telemetry data with browser/device/OS/referrer breakdowns',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    records: z.array(z.object({
      id: z.string(),
      eventType: z.string().optional(),
      page: z.string().optional(),
      pageLabel: z.string().optional(),
      referrer: z.string().optional(),
      referrerLabel: z.string().optional(),
      timestamp: z.string().optional(),
      browser: z.string().optional(),
      device: z.string().optional(),
      os: z.string().optional(),
      userAgent: z.string().optional(),
    })),
    totalCount: z.number(),
    pageViews: z.number(),
    uniquePages: z.array(z.object({
      page: z.string(),
      label: z.string(),
      count: z.number(),
    })),
    browsers: z.array(z.object({ label: z.string(), count: z.number() })),
    devices: z.array(z.object({ label: z.string(), count: z.number() })),
    operatingSystems: z.array(z.object({ label: z.string(), count: z.number() })),
    referrers: z.array(z.object({ label: z.string(), count: z.number() })),
  }),
  execute: async ({ context }) => {
    if (context.user.role !== 'Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });

    const { records: all } = await Telemetry.findAll({ limit: 2000 });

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
      .slice(0, 50)
      .map(r => ({
        id: r.id,
        eventType: r.eventType,
        page: r.page,
        pageLabel: friendlyLabel(r.page ?? ''),
        referrer: r.referrer,
        referrerLabel: parseReferrer(r.referrer ?? ''),
        timestamp: r.timestamp,
        browser: parseBrowser(r.userAgent ?? ''),
        device: parseDevice(r.userAgent ?? ''),
        os: parseOS(r.userAgent ?? ''),
        userAgent: r.userAgent,
      }));

    const browsers = countMap(records.map(r => parseBrowser(r.userAgent ?? '')));
    const devices = countMap(records.map(r => parseDevice(r.userAgent ?? '')));
    const operatingSystems = countMap(records.map(r => parseOS(r.userAgent ?? '')));
    const referrers = countMap(records.map(r => parseReferrer(r.referrer ?? '')));

    return { records: recent, totalCount: records.length, pageViews, uniquePages, browsers, devices, operatingSystems, referrers };
  },
});
