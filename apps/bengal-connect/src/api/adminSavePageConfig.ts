import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({
    id: z.string().optional(),
    pageName: z.string(),
    slug: z.string(),
    description: z.string().optional(),
    allowedRoles: z.array(z.string()),
    isCustomPage: z.boolean(),
    active: z.boolean(),
    icon: z.string().optional(),
    sortOrder: z.number().optional(),
    layout: z.string().optional(),
    mediaFiles: z.string().optional(), // JSON string
  }),
  outputSchema: z.object({ success: z.boolean(), id: z.string() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    const record = {
      pageName: input.pageName,
      slug: input.slug,
      description: input.description,
      allowedRoles: JSON.stringify(input.allowedRoles),
      isCustomPage: input.isCustomPage,
      active: input.active,
      icon: input.icon,
      sortOrder: input.sortOrder,
      layout: input.layout,
      mediaFiles: input.mediaFiles,
    };
    if (input.id) {
      await zite.pageConfigs.update({ id: input.id, record });
      return { success: true, id: input.id };
    }
    const created = await zite.pageConfigs.create({ record });
    return { success: true, id: created.id };
  },
});
