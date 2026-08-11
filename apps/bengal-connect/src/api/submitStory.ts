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
  description: 'Submit a new community story — enters Pending moderation queue',
  authenticated: true,
  inputSchema: z.object({
    title: z.string().min(1).max(200),
    content: z.string().min(1).max(50000),
    category: z.string().max(100).optional(),
    imageUrls: z.array(httpsUrl).max(10).optional(),
    anonymous: z.boolean().optional(),
  }),
  outputSchema: z.object({ success: z.boolean(), id: z.string() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (!input.title?.trim()) throw new ZiteError({ code: 'BAD_REQUEST', message: 'Title is required.' });
    if (!input.content?.trim()) throw new ZiteError({ code: 'BAD_REQUEST', message: 'Story content is required.' });

    const record = await zite.stories.create({
      record: {
        title: input.title.trim(),
        content: input.content.trim(),
        category: input.category,
        imageUrLs: input.imageUrls && input.imageUrls.length > 0
          ? JSON.stringify(input.imageUrls)
          : undefined,
        authorName: [context.user.firstName, context.user.lastName].filter(Boolean).join(' ') || context.user.email,
        authorEmail: context.user.email,
        authorUserId: context.user.id,
        anonymous: input.anonymous ?? false,
        status: 'Pending',
        submittedAt: new Date().toISOString(),
      },
    });
    return { success: true, id: record.id };
  },
});
