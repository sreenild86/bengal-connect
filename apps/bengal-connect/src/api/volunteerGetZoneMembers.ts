import { z } from 'zod';
import { createEndpoint, Members, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Volunteer: get approved members grouped by neighborhood/zone',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    zones: z.array(z.object({
      zone: z.string(),
      members: z.array(z.object({
        id: z.string(),
        fullName: z.string(),
        neighborhood: z.string(),
        hometown: z.string(),
        bloodGroup: z.string(),
        phone: z.string(),
      })),
    })),
    totalMembers: z.number(),
  }),
  execute: async ({ context }) => {
    const role = context.user.role;
    if (role !== 'Admin' && role !== 'Super Admin') {
      // Check custom role for Volunteer
      const member = await Members.findOne({ filters: { email: context.user.email, status: 'Approved' } });
      if (!member || (member.customRole ?? '').toLowerCase() !== 'volunteer') {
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
        fields: ['id', 'fullName', 'neighborhoodInBengaluru', 'hometown', 'bloodGroup', 'phone'],
      });
      allMembers.push(...batch.records);
      hasMore = batch.hasMore;
      offset += batch.records.length;
    }

    // Normalize neighborhood to a single-word zone name (case-insensitive, title-cased)
    function normalizeZone(raw: string | undefined | null): string {
      if (!raw || !raw.trim()) return 'Unknown';
      // Take the first word, strip commas/dots/dashes, title-case it
      const firstWord = raw.trim().split(/[\s,./\\-]+/)[0].replace(/[^a-zA-Z]/g, '');
      if (!firstWord) return 'Unknown';
      return firstWord.charAt(0).toUpperCase() + firstWord.slice(1).toLowerCase();
    }

    const zoneMap: Record<string, typeof allMembers> = {};
    for (const m of allMembers) {
      const zone = normalizeZone(m.neighborhoodInBengaluru as string);
      if (!zoneMap[zone]) zoneMap[zone] = [];
      zoneMap[zone].push(m);
    }

    const zones = Object.entries(zoneMap)
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([zone, members]) => ({
        zone,
        members: members
          .sort((a, b) => (a.fullName ?? '').localeCompare(b.fullName ?? ''))
          .map(m => ({
            id: m.id,
            fullName: m.fullName ?? '',
            neighborhood: (m.neighborhoodInBengaluru as string) ?? '',
            hometown: (m.hometown as string) ?? '',
            bloodGroup: (m.bloodGroup as string) ?? '',
            phone: (m.phone as string) ?? '',
          })),
      }));

    return { zones, totalMembers: allMembers.length };
  },
});
