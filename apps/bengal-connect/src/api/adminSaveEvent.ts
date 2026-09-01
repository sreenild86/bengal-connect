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
  description: 'Admin: create or update an event',
  authenticated: true,
  inputSchema: z.object({
    id: z.string().optional(),
    eventTitle: z.string().min(1).max(300),
    description: z.string().max(10000).optional(),
    location: z.string().max(500).optional(),
    eventDate: z.string().optional(),
    status: z.enum(['Draft', 'Upcoming', 'Published', 'Cancelled', 'Completed']),
    coverImageUrl: z.string().max(2000).optional().nullable(),
    maxAttendees: z.number().int().min(0).optional().nullable(),
    registrationFormId: z.string().optional(),
    visibility: z.enum(['Public', 'Members Only', 'Draft']).optional(),
    allowedRoles: z.string().optional(),
    soldOut: z.boolean().optional(),
    eventMode: z.enum(['Online', 'Offline']).optional(),
  }),
  outputSchema: z.object({ success: z.boolean(), id: z.string() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });

    if (input.coverImageUrl && input.coverImageUrl.trim()) {
      assertImageUrl(input.coverImageUrl.trim(), 'Cover image');
    }

    const record: Record<string, unknown> = {
      eventTitle: input.eventTitle.trim(),
      description: input.description?.trim(),
      location: input.location?.trim(),
      eventDate: input.eventDate,
      status: input.status,
      coverImageUrl: input.coverImageUrl?.trim() || '',
      maxAttendees: input.maxAttendees ?? undefined,
      registrationFormId: input.registrationFormId ?? '',
      visibility: input.visibility ?? 'Public',
      allowedRoles: input.allowedRoles?.trim() ?? '',
      soldOut: input.soldOut ?? false,
      eventMode: input.eventMode ?? 'Offline',
    };
    if (input.id) {
      await zite.events.update({ id: input.id, record });
      return { success: true, id: input.id };
    }
    const created = await zite.events.create({ record: { ...record, createdAt: new Date().toISOString() } });
    return { success: true, id: created.id };
  },
});
