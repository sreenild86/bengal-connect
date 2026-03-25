import { z } from 'zod';
import { createEndpoint, PageConfigs, Members } from 'zite-integrations-backend-sdk';

const MEMBER_DIRECTORY_SLUG = 'member-directory';

function parseRoles(raw?: string): string[] {
  try { return JSON.parse(raw ?? '[]') as string[]; } catch { return []; }
}

/** Fetch ALL approved members by paginating through the full dataset */
async function fetchAllApprovedMembers() {
  const all: { id: string; fullName?: string | null; customRole?: string | null }[] = [];
  let offset = 0;
  let hasMore = true;
  while (hasMore) {
    const { records, hasMore: more } = await Members.findAll({
      filters: { status: 'Approved' },
      fields: ['id', 'fullName', 'customRole'],
      limit: 2000,
      offset,
    });
    all.push(...records);
    hasMore = more;
    offset += records.length;
  }
  return all.filter(m => m.fullName);
}

export default createEndpoint({
  description: 'Get mentionable members for a page chat — filtered by the page\'s allowed roles',
  authenticated: true,
  inputSchema: z.object({ slug: z.string() }),
  outputSchema: z.object({
    members: z.array(z.object({ id: z.string(), fullName: z.string() })),
  }),
  execute: async ({ input }) => {
    const approved = await fetchAllApprovedMembers();

    // Member Directory — all approved members are eligible
    if (input.slug === MEMBER_DIRECTORY_SLUG) {
      return {
        members: approved
          .sort((a, b) => (a.fullName ?? '').localeCompare(b.fullName ?? ''))
          .map(m => ({ id: m.id, fullName: m.fullName! })),
      };
    }

    // Custom page — look up allowed roles
    const page = await PageConfigs.findOne({ filters: { slug: input.slug } });
    const allowedRoles = parseRoles(page?.allowedRoles);

    // No restriction, Public, or "Member" → all approved members are eligible
    const isUnrestricted =
      allowedRoles.length === 0 ||
      allowedRoles.includes('Public') ||
      allowedRoles.includes('Member');

    let eligible = approved;

    if (!isUnrestricted) {
      // Only keep members who have at least one of the required custom roles
      eligible = approved.filter(m => {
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
