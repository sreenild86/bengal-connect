import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { paginateAll } from '../lib/dbHelpers';

export default createEndpoint({
  description: 'Volunteer: get list of zones (neighborhoods) with member counts',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    zones: z.array(z.object({
      zone: z.string(),
      memberCount: z.number(),
    })),
    totalMembers: z.number(),
  }),
  execute: async ({ context }) => {
    await enrichCurrentUser(context);
    const role = context.user.role;
    if (role !== 'Admin' && role !== 'Super Admin') {
      const member = await zite.members.findOne({ filters: { email: context.user.email, status: 'Approved' } });
      const customRoles = (member?.customRole ?? '').split(',').map(s => s.trim().toLowerCase());
      if (!member || !customRoles.includes('volunteer')) {
        throw new ZiteError({ code: 'FORBIDDEN', message: 'Volunteer access required' });
      }
    }

    // Paginate through all approved members
    const allMembers = await paginateAll(({ offset, limit }) =>
      zite.members.findAll({
        filters: { status: 'Approved' },
        limit,
        offset,
        fields: ['id', 'neighborhoodInBengaluru'],
      })
    );

    function normalizeZone(raw: string | undefined | null): string {
      if (!raw || !raw.trim()) return 'Unknown';
      const firstWord = raw.trim().split(/[\s,./\\-]+/)[0].replace(/[^a-zA-Z]/g, '');
      if (!firstWord) return 'Unknown';
      return firstWord.charAt(0).toUpperCase() + firstWord.slice(1).toLowerCase();
    }

    const zoneMap: Record<string, number> = {};
    for (const m of allMembers) {
      const zone = normalizeZone(m.neighborhoodInBengaluru as string);
      zoneMap[zone] = (zoneMap[zone] || 0) + 1;
    }

    const zones = Object.entries(zoneMap)
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([zone, memberCount]) => ({ zone, memberCount }));

    return { zones, totalMembers: allMembers.length };
  },
});
