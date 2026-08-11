import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  description: 'Admin: upsert a site setting by key',
  authenticated: true,
  inputSchema: z.object({
    settingKey: z.string(),
    settingValue: z.string(),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    await zite.siteSettings.bulkCreate({
      records: [{ settingKey: input.settingKey, settingValue: input.settingValue }],
      matchOn: ['settingKey'],
    });
    return { success: true };
  },
});
