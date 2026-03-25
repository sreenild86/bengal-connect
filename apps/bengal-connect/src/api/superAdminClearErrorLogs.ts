import { z } from 'zod';
import { createEndpoint, ErrorLogs, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Super Admin: clear all error logs',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({ deleted: z.number() }),
  execute: async ({ context }) => {
    if (context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Super Admins only' });
    }

    let deleted = 0;
    let hasMore = true;
    while (hasMore) {
      const { records, hasMore: more } = await ErrorLogs.findAll({ limit: 100 });
      if (records.length === 0) break;
      for (const r of records) {
        await ErrorLogs.delete({ id: r.id });
        deleted++;
      }
      hasMore = more || records.length > 0;
      // Safety: if we've deleted 2000+ records, break to avoid timeout
      if (deleted >= 2000) break;
    }

    return { deleted };
  },
});
