import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  description: 'Super Admin: clear all error logs',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({ deleted: z.number() }),
  execute: async ({ context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Super Admins only' });
    }

    let deleted = 0;
    let hasMore = true;
    while (hasMore) {
      const { records, hasMore: more } = await zite.errorLogs.findAll({ limit: 100 });
      if (records.length === 0) break;
      for (const r of records) {
        await zite.errorLogs.delete({ id: r.id });
        deleted++;
      }
      hasMore = more || records.length > 0;
      // Safety: if we've deleted 2000+ records, break to avoid timeout
      if (deleted >= 2000) break;
    }

    return { deleted };
  },
});
