import { z } from 'zod';
import { createEndpoint, Telemetry } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Track a telemetry event — stores page, userAgent, referrer and timestamp',
  authenticated: true,
  inputSchema: z.object({
    eventType: z.string(),
    page: z.string(),
    referrer: z.string().optional(),
    userAgent: z.string().optional(),
    metadata: z.string().optional(),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input }) => {
    await Telemetry.create({
      record: {
        eventType: input.eventType,
        page: input.page,
        referrer: input.referrer,
        userAgent: input.userAgent,
        metadata: input.metadata,
        timestamp: new Date().toISOString(),
      },
    });
    return { success: true };
  },
});
