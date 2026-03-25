import { z } from 'zod';
import { createEndpoint, Members, ZiteError } from 'zite-integrations-backend-sdk';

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
    const role = context.user.role;
    if (role !== 'Admin' && role !== 'Super Admin') {
      const member = await Members.findOne({ filters: { email: context.user.email, status: 'Approved' } });
      const customRoles = (member?.customRole ?? '').split(',').map(s => s.trim().toLowerCase());
      if (!member || !customRoles.includes('volunteer')) {
        throw new ZiteError({ code: 'FORBIDDEN', message: 'Volunteer access required' });
      }
    }

    const allMembers: any[] = [];
    let offset = 0;
    let hasMore = true;
    while (hasMore) {
      const batch = await Members.findAll({
        filters: { status: 'Approved' },
        limit: 2000,
        offset,
        fields: ['id', 'neighborhoodInBengaluru'],
      });
      allMembers.push(...batch.records);
      hasMore = batch.hasMore;
      offset += batch.records.length;
    }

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
