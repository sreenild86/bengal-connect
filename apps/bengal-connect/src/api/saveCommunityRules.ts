import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  description: 'Super Admin: save BBB community rules and guidelines',
  authenticated: true,
  inputSchema: z.object({
    rules: z.array(z.string().min(1).max(1000)).min(1).max(100),
  }),
  outputSchema: z.object({ success: z.boolean(), updatedAt: z.string() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Super Admins only' });
    }

    const updatedAt = new Date().toISOString();
    const value = JSON.stringify({ rules: input.rules, updatedAt });

    const existing = await zite.siteSettings.findOne({ filters: { settingKey: 'community_rules' } });
    if (existing) {
      await zite.siteSettings.update({ id: existing.id, record: { settingValue: value } });
    } else {
      await zite.siteSettings.create({ record: { settingKey: 'community_rules', settingValue: value } });
    }

    return { success: true, updatedAt };
  },
});
