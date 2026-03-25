import { z } from 'zod';
import { createEndpoint, EventHistory, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Get archived registration data for a specific history record',
  authenticated: true,
  inputSchema: z.object({
    historyId: z.string(),
  }),
  outputSchema: z.object({
    title: z.string(),
    type: z.string(),
    registrations: z.array(z.record(z.string(), z.any())),
  }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    }

    const record = await EventHistory.findOne({ id: input.historyId });
    if (!record) throw new ZiteError({ code: 'NOT_FOUND', message: 'History record not found' });

    let registrations: Record<string, any>[] = [];
    if (record.registrationData) {
      try { registrations = JSON.parse(record.registrationData); } catch { /* ignore */ }
    }

    return {
      title: record.title ?? '',
      type: record.type ?? 'Event',
      registrations,
    };
  },
});
