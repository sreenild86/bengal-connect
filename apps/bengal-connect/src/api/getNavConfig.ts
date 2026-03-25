import { z } from 'zod';
import { createEndpoint, PageConfigs, Members } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    customPages: z.array(z.object({ slug: z.string(), pageName: z.string(), icon: z.string().optional() })),
    hiddenSlugs: z.array(z.string()),
  }),
  execute: async ({ context }) => {
    const member = await Members.findOne({ filters: { email: context.user.email } });
    const userRoles = [context.user.role ?? 'Member'];
    if (member?.customRole) userRoles.push(member.customRole);

    const { records: configs } = await PageConfigs.findAll({ filters: { active: true }, limit: 500 });

    const hiddenSlugs: string[] = [];
    const customPages: Array<{ slug: string; pageName: string; icon?: string; sortOrder?: number }> = [];

    for (const config of configs) {
      const allowedRoles: string[] = (() => { try { return JSON.parse(config.allowedRoles ?? '[]') as string[]; } catch { return []; } })();
      // Admin always sees everything
      const hasAccess = context.user.role === 'Admin' || allowedRoles.length === 0 || allowedRoles.some(r => userRoles.includes(r));

      if (config.isCustomPage) {
        if (hasAccess && config.slug) {
          customPages.push({ slug: config.slug, pageName: config.pageName ?? '', icon: config.icon, sortOrder: config.sortOrder });
        }
      } else {
        if (!hasAccess && config.slug) {
          hiddenSlugs.push(config.slug);
        }
      }
    }

    customPages.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

    return { customPages: customPages.map(p => ({ slug: p.slug, pageName: p.pageName, icon: p.icon })), hiddenSlugs };
  },
});
