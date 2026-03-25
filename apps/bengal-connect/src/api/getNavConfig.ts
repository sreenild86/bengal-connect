import { z } from 'zod';
import { createEndpoint, PageConfigs, Members } from 'zite-integrations-backend-sdk';

function parseRoles(raw?: string): string[] {
  try { return JSON.parse(raw ?? '[]') as string[]; } catch { return []; }
}

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    customPages: z.array(z.object({ slug: z.string(), pageName: z.string(), icon: z.string().optional() })),
    hiddenSlugs: z.array(z.string()),
  }),
  execute: async ({ context }) => {
    const { records: configs } = await PageConfigs.findAll({ filters: { active: true }, limit: 500 });

    // Non-logged-in user: show only Public pages, hide non-public built-in pages that have a config
    if (!context?.user) {
      const hiddenSlugs: string[] = [];
      const customPages: Array<{ slug: string; pageName: string; icon?: string }> = [];
      for (const config of configs) {
        const allowedRoles = parseRoles(config.allowedRoles);
        const isPublic = allowedRoles.includes('Public');
        if (config.isCustomPage) {
          if (isPublic && config.slug) customPages.push({ slug: config.slug, pageName: config.pageName ?? '', icon: config.icon });
        } else {
          if (!isPublic && config.slug) hiddenSlugs.push(config.slug);
        }
      }
      return { customPages, hiddenSlugs };
    }

    // Logged-in user
    const member = await Members.findOne({ filters: { email: context!.user.email } });
    const userRoles = [context!.user.role ?? 'Member', 'Public']; // Public is always accessible to logged-in users too
    if (member?.customRole) {
      member.customRole.split(',').map(s => s.trim()).filter(Boolean).forEach(r => userRoles.push(r));
    }

    const hiddenSlugs: string[] = [];
    const customPages: Array<{ slug: string; pageName: string; icon?: string; sortOrder?: number }> = [];

    for (const config of configs) {
      const allowedRoles = parseRoles(config.allowedRoles);
      const hasAccess = (context!.user.role === 'Admin' || context!.user.role === 'Super Admin') || allowedRoles.length === 0 || allowedRoles.some(r => userRoles.includes(r));

      if (config.isCustomPage) {
        if (hasAccess && config.slug) customPages.push({ slug: config.slug, pageName: config.pageName ?? '', icon: config.icon, sortOrder: config.sortOrder });
      } else {
        if (!hasAccess && config.slug) hiddenSlugs.push(config.slug);
      }
    }

    customPages.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    return { customPages: customPages.map(p => ({ slug: p.slug, pageName: p.pageName, icon: p.icon })), hiddenSlugs };
  },
});
