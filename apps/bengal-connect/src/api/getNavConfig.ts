import { z } from 'zod';
import { createEndpoint, PageConfigs, Members, Users } from 'zite-integrations-backend-sdk';

function parseRoles(raw?: string): string[] {
  try { return JSON.parse(raw ?? '[]') as string[]; } catch { return []; }
}

export default createEndpoint({
  // NOT authenticated — must work for anonymous visitors too
  inputSchema: z.object({ email: z.string().optional() }),
  outputSchema: z.object({
    customPages: z.array(z.object({ slug: z.string(), pageName: z.string(), icon: z.string().optional() })),
    hiddenSlugs: z.array(z.string()),
  }),
  execute: async ({ input, context }) => {
    const { records: configs } = await PageConfigs.findAll({ filters: { active: true }, limit: 500 });

    const userEmail = input.email?.trim();

    // Build the user's role set
    const userRoles = new Set<string>(['Public']);
    let isAdmin = false;

    if (userEmail) {
      userRoles.add('Member');

      // Look up the member to get their roles
      try {
        const member = await Members.findOne({ filters: { email: userEmail } });
        if (member) {
          // Check user role from Users table
          const { records: users } = await Users.findAll({ filters: { email: userEmail }, limit: 1 });
          const userRole = (users[0]?.role ?? '').trim();
          if (userRole) userRoles.add(userRole);
          isAdmin = userRole === 'Admin' || userRole === 'Super Admin';

          if (member.customRole) {
            member.customRole.split(',').map((s: string) => s.trim()).filter(Boolean).forEach((r: string) => userRoles.add(r));
          }
        }
      } catch {}
    }

    const hiddenSlugs: string[] = [];
    const customPages: Array<{ slug: string; pageName: string; icon?: string; sortOrder?: number }> = [];

    for (const config of configs) {
      if (!config.slug) continue;

      const allowedRoles = parseRoles(config.allowedRoles);

      const hasAccess =
        isAdmin ||
        allowedRoles.length === 0 ||
        allowedRoles.some(r => userRoles.has(r));

      if (config.isCustomPage) {
        if (hasAccess) {
          customPages.push({
            slug: config.slug,
            pageName: config.pageName ?? '',
            icon: config.icon,
            sortOrder: config.sortOrder,
          });
        }
      } else {
        if (!hasAccess) {
          hiddenSlugs.push(config.slug);
        }
      }
    }

    customPages.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    return {
      customPages: customPages.map(p => ({ slug: p.slug, pageName: p.pageName, icon: p.icon })),
      hiddenSlugs,
    };
  },
});
