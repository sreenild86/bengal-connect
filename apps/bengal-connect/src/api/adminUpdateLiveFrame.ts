import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  authenticated: true,
  description: 'Updates the current live frame URL so home page viewers see a near-live feed',
  inputSchema: z.object({
    frameUrl: z.string().regex(/^https:\/\//, 'Frame URL must use HTTPS').max(2000),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    }
    const existing = await zite.siteSettings.findOne({ filters: { settingKey: 'liveCurrentFrameUrl' } });
    if (existing) {
      await zite.siteSettings.update({ id: existing.id, record: { settingValue: input.frameUrl } });
    } else {
      await zite.siteSettings.create({ record: { settingKey: 'liveCurrentFrameUrl', settingValue: input.frameUrl } });
    }
    return { success: true };
  },
});
