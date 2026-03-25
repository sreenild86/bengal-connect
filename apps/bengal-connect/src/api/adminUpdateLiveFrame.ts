import { z } from 'zod';
import { createEndpoint, ZiteError, SiteSettings } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  description: 'Updates the current live frame URL so home page viewers see a near-live feed',
  inputSchema: z.object({
    frameUrl: z.string().regex(/^https:\/\//, 'Frame URL must use HTTPS').max(2000),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    }
    const existing = await SiteSettings.findOne({ filters: { settingKey: 'liveCurrentFrameUrl' } });
    if (existing) {
      await SiteSettings.update({ id: existing.id, record: { settingValue: input.frameUrl } });
    } else {
      await SiteSettings.create({ record: { settingKey: 'liveCurrentFrameUrl', settingValue: input.frameUrl } });
    }
    return { success: true };
  },
});
