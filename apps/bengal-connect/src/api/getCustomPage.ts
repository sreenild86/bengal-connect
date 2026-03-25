import { z } from 'zod';
import { createEndpoint, PageConfigs, PageFields, Members } from 'zite-integrations-backend-sdk';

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
  authenticated: true,
  inputSchema: z.object({ slug: z.string() }),
  outputSchema: z.object({
    page: pageShape.nullable(),
    fields: z.array(fieldShape),
    hasAccess: z.boolean(),
  }),
  execute: async ({ input, context }) => {
    const pageResult = await PageConfigs.findOne({ filters: { slug: input.slug } });
    if (!pageResult || !pageResult.active) return { page: null, fields: [], hasAccess: false };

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
    let hasAccess = isPublic;
    if (!hasAccess && context?.user) {
      if ((context.user.role === 'Admin' || context.user.role === 'Super Admin')) {
        hasAccess = true;
      } else {
        const member = await Members.findOne({ filters: { email: context.user.email } });
        const userRoles = [context.user.role ?? 'Member', 'Public'];
        if (member?.customRole) {
          member.customRole.split(',').map((s: string) => s.trim()).filter(Boolean).forEach((r: string) => userRoles.push(r));
        }
        hasAccess = allowedRoles.length === 0 || allowedRoles.some(r => userRoles.includes(r));
      }
    }

    if (!hasAccess) return { page, fields: [], hasAccess: false };

    const fieldsResult = await PageFields.findAll({ filters: { pageId: pageResult.id }, limit: 100 });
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
