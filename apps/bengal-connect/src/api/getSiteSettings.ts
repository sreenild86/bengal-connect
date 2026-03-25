import { z } from 'zod';
import { createEndpoint, SiteSettings } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Get all site settings (public)',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    settings: z.record(z.string(), z.string()),
  }),
  execute: async () => {
    const { records } = await SiteSettings.findAll({});
    const settings: Record<string, string> = {};
    for (const r of records) {
      if (r.settingKey) settings[r.settingKey] = r.settingValue ?? '';
    }
    return { settings };
  },
});
