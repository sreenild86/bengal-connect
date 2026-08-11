import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

const ALLOWED_IMAGE_EXT = new Set(['jpg', 'jpeg', 'png', 'gif', 'webp', 'heic', 'heif', 'avif']);
function extractExt(url: string): string {
  return (url.split('?')[0].split('.').pop() ?? '').toLowerCase();
}

const httpsUrl = z
  .string()
  .regex(/^https:\/\//, 'Image URLs must use HTTPS')
  .max(2000)
  .refine(url => ALLOWED_IMAGE_EXT.has(extractExt(url)), {
    message: 'Only image files are allowed: jpg, jpeg, png, gif, webp, heic, heif, avif',
  });

export default createEndpoint({
  description: 'Update a story submitted by the current user (only Pending stories can be edited)',
  authenticated: true,
  inputSchema: z.object({
    id: z.string(),
    title: z.string().min(1).max(200),
    content: z.string().min(1).max(50000),
    category: z.string().max(100).optional(),
    imageUrls: z.array(httpsUrl).max(10).optional(),
    anonymous: z.boolean().optional(),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    const story = await zite.stories.findOne({ id: input.id });
    if (!story) throw new ZiteError({ code: 'NOT_FOUND', message: 'Story not found.' });
    if (story.authorUserId !== context.user.id) throw new ZiteError({ code: 'FORBIDDEN', message: 'You can only edit your own stories.' });
    if (story.status !== 'Pending') throw new ZiteError({ code: 'BAD_REQUEST', message: 'Only pending stories can be edited.' });

    await zite.stories.update({
      id: input.id,
      record: {
        title: input.title.trim(),
        content: input.content.trim(),
        category: input.category,
        imageUrLs: input.imageUrls && input.imageUrls.length > 0
          ? JSON.stringify(input.imageUrls)
          : undefined,
        anonymous: input.anonymous ?? false,
        submittedAt: new Date().toISOString(),
      },
    });
    return { success: true };
  },
});
