import { z } from 'zod';
import { createEndpoint, SiteSettings, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Admin: upsert a site setting by key',
  authenticated: true,
  inputSchema: z.object({
    settingKey: z.string(),
    settingValue: z.string(),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    await SiteSettings.bulkCreate({
      records: [{ settingKey: input.settingKey, settingValue: input.settingValue }],
      matchOn: ['settingKey'],
    });
    return { success: true };
  },
});
