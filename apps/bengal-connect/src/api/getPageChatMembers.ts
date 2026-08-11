import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';
import { paginateAll } from '../lib/dbHelpers';

const MEMBER_DIRECTORY_SLUG = 'member-directory';

function parseRoles(raw?: string): string[] {
  try { return JSON.parse(raw ?? '[]') as string[]; } catch { return []; }
}

export default createEndpoint({
  description: 'Get mentionable members for a page chat — filtered by the page\'s allowed roles',
  authenticated: true,
  inputSchema: z.object({ slug: z.string() }),
  outputSchema: z.object({
    members: z.array(z.object({ id: z.string(), fullName: z.string() })),
  }),
  execute: async ({ input }) => {
    // Paginate through all approved members
    const approved = await paginateAll(({ offset, limit }) =>
      zite.members.findAll({
        filters: { status: 'Approved' },
        fields: ['id', 'fullName', 'customRole'],
        limit,
        offset,
      })
    );

    const withName = approved.filter(m => m.fullName);

    // Member Directory — all approved members are eligible
    if (input.slug === MEMBER_DIRECTORY_SLUG) {
      return {
        members: withName
          .sort((a, b) => (a.fullName ?? '').localeCompare(b.fullName ?? ''))
          .map(m => ({ id: m.id, fullName: m.fullName! })),
      };
    }

    // Custom page — look up allowed roles
    const page = await zite.pageConfigs.findOne({ filters: { slug: input.slug } });
    const allowedRoles = parseRoles(page?.allowedRoles);

    const isUnrestricted =
      allowedRoles.length === 0 ||
      allowedRoles.includes('Public') ||
      allowedRoles.includes('Member');

    let eligible = withName;

    if (!isUnrestricted) {
      eligible = withName.filter(m => {
        const memberRoles = (m.customRole ?? '')
          .split(',')
          .map(r => r.trim())
          .filter(Boolean);
        return allowedRoles.some(r => memberRoles.includes(r));
      });
    }

    return {
      members: eligible
        .sort((a, b) => (a.fullName ?? '').localeCompare(b.fullName ?? ''))
        .map(m => ({ id: m.id, fullName: m.fullName! })),
    };
  },
});
