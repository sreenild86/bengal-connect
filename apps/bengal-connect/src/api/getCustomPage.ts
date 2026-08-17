import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

function parseRoles(raw?: string): string[] {
  try { return JSON.parse(raw ?? '[]') as string[]; } catch { return []; }
}

const mediaFileSchema = z.object({
  id: z.string(),
  name: z.string(),
  url: z.string(),
  fileType: z.enum(['audio', 'video']),
});

const pageShape = z.object({
  id: z.string(),
  pageName: z.string(),
  description: z.string().optional(),
  icon: z.string().optional(),
  allowedRoles: z.array(z.string()),
  active: z.boolean(),
  isPublic: z.boolean(),
  layout: z.string(),
  mediaFiles: z.array(mediaFileSchema),
});

const fieldShape = z.object({
  id: z.string(),
  fieldLabel: z.string(),
  fieldKey: z.string(),
  fieldType: z.string(),
  placeholder: z.string().optional(),
  options: z.array(z.string()),
  required: z.boolean(),
  sortOrder: z.number().optional(),
});

export default createEndpoint({
  // Not authenticated — public custom pages should be viewable without login
  inputSchema: z.object({ slug: z.string() }),
  outputSchema: z.object({
    page: pageShape.nullable(),
    fields: z.array(fieldShape),
    hasAccess: z.boolean(),
  }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    const pageResult = await zite.pageConfigs.findOne({ filters: { slug: input.slug } });
    if (!pageResult || !pageResult.active) return { page: null, fields: [] as z.infer<typeof fieldShape>[], hasAccess: false };

    const allowedRoles = parseRoles(pageResult.allowedRoles);
    const isPublic = allowedRoles.includes('Public');

    const page = {
      id: pageResult.id,
      pageName: pageResult.pageName ?? '',
      description: pageResult.description,
      icon: pageResult.icon,
      allowedRoles,
      active: pageResult.active ?? true,
      isPublic,
      layout: pageResult.layout ?? 'default',
      mediaFiles: (() => { try { return JSON.parse(pageResult.mediaFiles ?? '[]'); } catch { return []; } })(),
    };

    // Determine access
    const user = context?.user;
    const userRole = (user?.role ?? '').trim();
    const isAdmin = userRole === 'Admin' || userRole === 'Super Admin';
    let hasAccess = isPublic || isAdmin || allowedRoles.length === 0;

    if (!hasAccess && user) {
      // Build role set: always include 'Member' and 'Public' for any logged-in user
      const userRoles = new Set<string>(['Public', 'Member']);
      if (userRole) userRoles.add(userRole);
      try {
        const member = await zite.members.findOne({ filters: { email: user.email } });
        if (member?.customRole) {
          member.customRole.split(',').map((s: string) => s.trim()).filter(Boolean).forEach((r: string) => userRoles.add(r));
        }
      } catch {}
      hasAccess = allowedRoles.some(r => userRoles.has(r));
    }

    if (!hasAccess) return { page, fields: [] as z.infer<typeof fieldShape>[], hasAccess: false };

    const fieldsResult = await zite.pageFields.findAll({ filters: { pageId: pageResult.id }, limit: 100 });
    const fields = fieldsResult.records
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
      .map(f => ({
        id: f.id,
        fieldLabel: f.fieldLabel ?? '',
        fieldKey: f.fieldKey ?? '',
        fieldType: f.fieldType ?? 'short_text',
        placeholder: f.placeholder,
        options: (() => { try { return JSON.parse(f.options ?? '[]') as string[]; } catch { return []; } })(),
        required: f.required ?? false,
        sortOrder: f.sortOrder,
      }));

    return { page, fields, hasAccess: true };
  },
});
