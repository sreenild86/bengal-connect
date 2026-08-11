import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  authenticated: true,
  description: 'Appends an uploaded video chunk URL to the live stream queue',
  inputSchema: z.object({
    chunkIndex: z.number().int().min(0),
    chunkUrl: z.string().regex(/^https:\/\//, 'Chunk URL must use HTTPS').max(2000),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    }

    const existing = await zite.siteSettings.findOne({ filters: { settingKey: 'liveChunks' } });
    let chunks: Array<{ index: number; url: string }> = [];
    if (existing?.settingValue) {
      try { chunks = JSON.parse(existing.settingValue); } catch {}
    }

    chunks.push({ index: input.chunkIndex, url: input.chunkUrl });

    // Always keep chunk 0 (WebM init/header segment) + last 99 others
    const initChunk = chunks.find(c => c.index === 0);
    const rest = chunks.filter(c => c.index !== 0);
    const trimmedRest = rest.slice(Math.max(0, rest.length - 99));
    const final = initChunk ? [initChunk, ...trimmedRest] : trimmedRest.slice(-100);

    const value = JSON.stringify(final);
    if (existing) {
      await zite.siteSettings.update({ id: existing.id, record: { settingValue: value } });
    } else {
      await zite.siteSettings.create({ record: { settingKey: 'liveChunks', settingValue: value } });
    }

    return { success: true };
  },
});
