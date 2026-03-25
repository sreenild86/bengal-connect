import { z } from 'zod';
import { createEndpoint, SiteSettings, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({ content: z.string() }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Super Admin')
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Super Admin only' });

    // Upsert NDA content in site settings
    const existing = await SiteSettings.findOne({ filters: { settingKey: 'nda_content' } });
    if (existing) {
      await SiteSettings.update({ id: existing.id, record: { settingValue: input.content } });
    } else {
      await SiteSettings.create({ record: { settingKey: 'nda_content', settingValue: input.content } });
    }

    return { success: true };
  },
});
