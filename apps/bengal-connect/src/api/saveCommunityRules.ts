import { z } from 'zod';
import { createEndpoint, SiteSettings, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Super Admin: save BBB community rules and guidelines',
  authenticated: true,
  inputSchema: z.object({
    rules: z.array(z.string().min(1).max(1000)).min(1).max(100),
  }),
  outputSchema: z.object({ success: z.boolean(), updatedAt: z.string() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Super Admins only' });
    }

    const updatedAt = new Date().toISOString();
    const value = JSON.stringify({ rules: input.rules, updatedAt });

    const existing = await SiteSettings.findOne({ filters: { settingKey: 'community_rules' } });
    if (existing) {
      await SiteSettings.update({ id: existing.id, record: { settingValue: value } });
    } else {
      await SiteSettings.create({ record: { settingKey: 'community_rules', settingValue: value } });
    }

    return { success: true, updatedAt };
  },
});
