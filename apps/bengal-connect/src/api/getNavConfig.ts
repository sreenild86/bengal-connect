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

    const userRole = (context.user.role ?? '').trim();
    const isAdmin = userRole === 'Admin' || userRole === 'Super Admin';

    // Build the user's role list — always include 'Member' and 'Public' for any logged-in user
    const userRoles = new Set<string>(['Public', 'Member']);
    if (userRole) userRoles.add(userRole);

    // Add custom roles from Members table
    try {
      const member = await Members.findOne({ filters: { email: context.user.email } });
      if (member?.customRole) {
        member.customRole.split(',').map(s => s.trim()).filter(Boolean).forEach(r => userRoles.add(r));
      }
    } catch {
      // If Members lookup fails, continue with base roles
    }

    const hiddenSlugs: string[] = [];
    const customPages: Array<{ slug: string; pageName: string; icon?: string; sortOrder?: number }> = [];

    for (const config of configs) {
      if (!config.slug) continue;

      const allowedRoles = parseRoles(config.allowedRoles);

      // Admin/Super Admin always have access to every page
      // Also grant access if no roles are configured (open to all) or if any role matches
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
