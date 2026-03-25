import { z } from 'zod';
import { createEndpoint, PageConfigs, PageFields, Members } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({ slug: z.string() }),
  outputSchema: z.object({
    page: z.object({
      id: z.string(),
      pageName: z.string(),
      description: z.string().optional(),
      icon: z.string().optional(),
      allowedRoles: z.array(z.string()),
      active: z.boolean(),
    }).nullable(),
    fields: z.array(z.object({
      id: z.string(),
      fieldLabel: z.string(),
      fieldKey: z.string(),
      fieldType: z.string(),
      placeholder: z.string().optional(),
      options: z.array(z.string()),
      required: z.boolean(),
      sortOrder: z.number().optional(),
    })),
    hasAccess: z.boolean(),
  }),
  execute: async ({ input, context }) => {
    const pageResult = await PageConfigs.findOne({ filters: { slug: input.slug } });
    if (!pageResult || !pageResult.active) return { page: null, fields: [], hasAccess: false };

    const allowedRoles: string[] = (() => { try { return JSON.parse(pageResult.allowedRoles ?? '[]') as string[]; } catch { return []; } })();

    const member = await Members.findOne({ filters: { email: context.user.email } });
    const userRoles = [context.user.role ?? 'Member'];
    if (member?.customRole) userRoles.push(member.customRole);
    // Admin always has access
    const hasAccess = context.user.role === 'Admin' || allowedRoles.length === 0 || allowedRoles.some(r => userRoles.includes(r));

    const page = {
      id: pageResult.id,
      pageName: pageResult.pageName ?? '',
      description: pageResult.description,
      icon: pageResult.icon,
      allowedRoles,
      active: pageResult.active ?? true,
    };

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
