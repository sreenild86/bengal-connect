import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

const mediaFileSchema = z.object({
  id: z.string(),
  name: z.string(),
  url: z.string(),
  fileType: z.enum(['audio', 'video']),
});

const configShape = z.object({
  id: z.string(),
  pageName: z.string(),
  slug: z.string(),
  description: z.string().optional(),
  allowedRoles: z.array(z.string()),
  isCustomPage: z.boolean(),
  active: z.boolean(),
  icon: z.string().optional(),
  sortOrder: z.number().optional(),
  layout: z.string().optional(),
  mediaFiles: z.array(mediaFileSchema),
});

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({ configs: z.array(configShape) }),
  execute: async ({ context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    const result = await zite.pageConfigs.findAll({ limit: 500 });
    return {
      configs: result.records.map(r => ({
        id: r.id,
        pageName: r.pageName ?? '',
        slug: r.slug ?? '',
        description: r.description,
        allowedRoles: (() => { try { return JSON.parse(r.allowedRoles ?? '[]') as string[]; } catch { return []; } })(),
        isCustomPage: r.isCustomPage ?? false,
        active: r.active ?? true,
        icon: r.icon,
        sortOrder: r.sortOrder,
        layout: r.layout ?? 'default',
        mediaFiles: (() => { try { return JSON.parse(r.mediaFiles ?? '[]'); } catch { return []; } })(),
      })),
    };
  },
});
