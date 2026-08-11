import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  description: 'Get all site settings (public)',
  
  inputSchema: z.object({}),
  outputSchema: z.object({
    settings: z.record(z.string(), z.string()),
  }),
  execute: async () => {
    const { records } = await zite.siteSettings.findAll({});
    const settings: Record<string, string> = {};
    for (const r of records) {
      if (r.settingKey) settings[r.settingKey] = r.settingValue ?? '';
    }
    return { settings };
  },
});
