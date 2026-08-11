import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({ content: z.string() }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Super Admin')
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Super Admin only' });

    // Upsert NDA content in site settings
    const existing = await zite.siteSettings.findOne({ filters: { settingKey: 'nda_content' } });
    if (existing) {
      await zite.siteSettings.update({ id: existing.id, record: { settingValue: input.content } });
    } else {
      await zite.siteSettings.create({ record: { settingKey: 'nda_content', settingValue: input.content } });
    }

    return { success: true };
  },
});
