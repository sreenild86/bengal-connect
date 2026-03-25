import { z } from 'zod';
import { createEndpoint, SiteSettings } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Admin: upsert a site setting by key',
  authenticated: true,
  inputSchema: z.object({
    settingKey: z.string(),
    settingValue: z.string(),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin') throw new Error('Forbidden');
    await SiteSettings.bulkCreate({
      records: [{ settingKey: input.settingKey, settingValue: input.settingValue }],
      matchOn: ['settingKey'],
    });
    return { success: true };
  },
});
