import { z } from 'zod';
import { createEndpoint, Telemetry, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Admin: get telemetry data',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    records: z.array(z.object({
      id: z.string(),
      eventType: z.string().optional(),
      page: z.string().optional(),
      userAgent: z.string().optional(),
      ipAddress: z.string().optional(),
      referrer: z.string().optional(),
      timestamp: z.string().optional(),
      metadata: z.string().optional(),
    })),
    totalCount: z.number(),
    pageViews: z.number(),
    uniquePages: z.array(z.object({ page: z.string(), count: z.number() })),
  }),
  execute: async ({ context }) => {
    if (context.user.role !== 'Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    const { records } = await Telemetry.findAll({ limit: 500 });
    const pageViews = records.filter(r => r.eventType === 'page_view').length;
    const pageCounts: Record<string, number> = {};
    records.forEach(r => {
      if (r.page) pageCounts[r.page] = (pageCounts[r.page] ?? 0) + 1;
    });
    const uniquePages = Object.entries(pageCounts).map(([page, count]) => ({ page, count })).sort((a, b) => b.count - a.count);
    return { records: records.slice(0, 100), totalCount: records.length, pageViews, uniquePages };
  },
});
