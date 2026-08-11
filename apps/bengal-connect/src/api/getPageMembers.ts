import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';
import { paginateAll } from '../lib/dbHelpers';

function parseRoles(raw?: string): string[] {
  try { return JSON.parse(raw ?? '[]') as string[]; } catch { return []; }
}

const memberItemSchema = z.object({
  id: z.string(),
  fullName: z.string(),
  profession: z.string(),
  profilePhotoUrl: z.string(),
  customRoles: z.array(z.string()),
  hasSubmitted: z.boolean(),
  isSelf: z.boolean(),
});

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({ slug: z.string() }),
  outputSchema: z.object({
    members: z.array(memberItemSchema),
    hasAccess: z.boolean(),
    pageId: z.string(),
  }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    const pageResult = await zite.pageConfigs.findOne({ filters: { slug: input.slug } });
    if (!pageResult || !pageResult.active) return { members: [], hasAccess: false, pageId: '' };

    const allowedRoles = parseRoles(pageResult.allowedRoles);
    const isPublic = allowedRoles.includes('Public');

    let hasAccess = isPublic;
    if (!hasAccess && context?.user) {
      if ((context.user.role === 'Admin' || context.user.role === 'Super Admin')) {
        hasAccess = true;
      } else {
        const viewer = await zite.members.findOne({ filters: { email: context.user.email } });
        const viewerRoles = [context.user.role ?? 'Member'];
        if (viewer?.customRole) {
          viewer.customRole.split(',').map((s: string) => s.trim()).filter(Boolean).forEach((r: string) => viewerRoles.push(r));
        }
        hasAccess = allowedRoles.length === 0 || allowedRoles.some(r => viewerRoles.includes(r));
      }
    }
    if (!hasAccess) return { members: [], hasAccess: false, pageId: '' };

    const callerEmail = context?.user?.email ?? null;

    // Paginate through all approved members (handles >2000)
    const allMembers = await paginateAll(({ offset, limit }) =>
      zite.members.findAll({
        filters: { status: 'Approved' },
        limit,
        offset,
        fields: ['id', 'fullName', 'profession', 'profilePhoto', 'email', 'customRole'],
      })
    );

    const hasMemberRole = allowedRoles.includes('Member') || isPublic;
    const customAllowed = allowedRoles.filter(r => r !== 'Member' && r !== 'Public' && r !== 'Admin');

    const filtered = allMembers.filter(m => {
      if (hasMemberRole) return true;
      if (customAllowed.length === 0) return false;
      const memberCustomRoles = (m.customRole ?? '').split(',').map((s: string) => s.trim()).filter(Boolean);
      return customAllowed.some(r => memberCustomRoles.includes(r));
    });

    const members = filtered.map(m => ({
      id: m.id,
      fullName: m.fullName ?? '',
      profession: m.profession ?? '',
      profilePhotoUrl: (m.profilePhoto?.[0]?.url) ?? '',
      customRoles: (m.customRole ?? '').split(',').map((s: string) => s.trim()).filter(Boolean),
      hasSubmitted: false,
      isSelf: callerEmail !== null && m.email === callerEmail,
    }));

    return { members, hasAccess: true, pageId: pageResult.id };
  },
});
