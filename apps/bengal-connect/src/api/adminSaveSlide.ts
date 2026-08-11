import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

const ALLOWED_IMAGE_EXT = new Set(['jpg', 'jpeg', 'png', 'gif', 'webp', 'heic', 'heif', 'avif']);

function extractExt(url: string): string {
  return (url.split('?')[0].split('.').pop() ?? '').toLowerCase();
}

function assertImageUrl(url: string, fieldName: string) {
  if (!/^https:\/\//.test(url)) {
    throw new ZiteError({ code: 'BAD_REQUEST', message: `${fieldName} must use HTTPS.` });
  }
  const ext = extractExt(url);
  if (!ALLOWED_IMAGE_EXT.has(ext)) {
    throw new ZiteError({
      code: 'BAD_REQUEST',
      message: `${fieldName}: ".${ext || 'unknown'}" is not allowed. Allowed image types: jpg, jpeg, png, gif, webp, heic, heif, avif.`,
    });
  }
}

export default createEndpoint({
  description: 'Admin: create or update a hero slide',
  authenticated: true,
  inputSchema: z.object({
    id: z.string().optional(),
    label: z.string().min(1).max(200),
    caption: z.string().max(500).optional(),
    imageUrl: z.string().regex(/^https:\/\//, 'Must use HTTPS').max(2000),
    sortOrder: z.number().optional(),
    active: z.boolean(),
  }),
  outputSchema: z.object({ success: z.boolean(), id: z.string() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });

    assertImageUrl(input.imageUrl, 'Slide image');

    const record = {
      label: input.label.trim(),
      caption: input.caption?.trim(),
      imageUrl: input.imageUrl,
      sortOrder: input.sortOrder,
      active: input.active,
    };
    if (input.id) {
      await zite.heroSlides.update({ id: input.id, record });
      return { success: true, id: input.id };
    }
    const created = await zite.heroSlides.create({ record });
    return { success: true, id: created.id };
  },
});
