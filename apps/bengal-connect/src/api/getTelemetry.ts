import { z } from 'zod';
import { createEndpoint, Telemetry, ZiteError } from 'zite-integrations-backend-sdk';

const TRACKED_PAGES: Record<string, string> = {
  '/': 'Home',
  '/register': 'BBB Registration',
  '/members': 'Members',
  '/stories': 'Stories',
  '/media': 'Gallery',
  '/events': 'Events',
  '/announcements': 'Announcements',
  '/profile': 'Profile',
  '/my-submissions': 'My Submissions',
};

// The 7 key pages to always show in the dashboard
const KEY_PAGES = [
  { path: '/', label: 'Home', emoji: '🏠' },
  { path: '/register', label: 'BBB Registration', emoji: '📝' },
  { path: '/members', label: 'Members', emoji: '👥' },
  { path: '/stories', label: 'Stories', emoji: '📖' },
  { path: '/media', label: 'Gallery', emoji: '🖼️' },
  { path: '/events', label: 'Events', emoji: '📅' },
  { path: '/announcements', label: 'Announcements', emoji: '📢' },
];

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
  description: 'Admin: get telemetry data with browser/device/OS/referrer breakdowns and key page hit counts',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    totalCount: z.number(),
    pageViews: z.number(),
    keyPages: z.array(z.object({
      path: z.string(),
      label: z.string(),
      emoji: z.string(),
      count: z.number(),
    })),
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
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });

    const { records: all } = await Telemetry.findAll({ limit: 2000 });

    const records = all.filter(r => isTrackedPage(r.page ?? ''));
    const pageViews = records.filter(r => r.eventType === 'page_view').length;

    // Count hits per exact page path
    const pageCounts: Record<string, number> = {};
    records.forEach(r => {
      if (r.page) pageCounts[r.page] = (pageCounts[r.page] ?? 0) + 1;
    });

    // Build keyPages with exact path match counts
    const keyPages = KEY_PAGES.map(kp => ({
      ...kp,
      count: pageCounts[kp.path] ?? 0,
    }));

    const uniquePages = Object.entries(pageCounts)
      .map(([page, count]) => ({ page, label: friendlyLabel(page), count }))
      .sort((a, b) => b.count - a.count);

    const browsers = countMap(records.map(r => parseBrowser(r.userAgent ?? '')));
    const devices = countMap(records.map(r => parseDevice(r.userAgent ?? '')));
    const operatingSystems = countMap(records.map(r => parseOS(r.userAgent ?? '')));
    const referrers = countMap(records.map(r => parseReferrer(r.referrer ?? '')));

    return { totalCount: records.length, pageViews, keyPages, uniquePages, browsers, devices, operatingSystems, referrers };
  },
});
