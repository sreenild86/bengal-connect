import { z } from 'zod';
import { createEndpoint, Members, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Volunteer: get approved members for a specific zone',
  authenticated: true,
  inputSchema: z.object({
    zone: z.string(),
  }),
  outputSchema: z.object({
    members: z.array(z.object({
      id: z.string(),
      fullName: z.string(),
      neighborhood: z.string(),
      bloodGroup: z.string(),

    })),
  }),
  execute: async ({ input, context }) => {
    const role = context.user.role;
    if (role !== 'Admin' && role !== 'Super Admin') {
      const member = await Members.findOne({ filters: { email: context.user.email, status: 'Approved' } });
      const customRoles = (member?.customRole ?? '').split(',').map(s => s.trim().toLowerCase());
      if (!member || !customRoles.includes('volunteer')) {
        throw new ZiteError({ code: 'FORBIDDEN', message: 'Volunteer access required' });
      }
    }

    function normalizeZone(raw: string | undefined | null): string {
      if (!raw || !raw.trim()) return 'Unknown';
      const firstWord = raw.trim().split(/[\s,./\\-]+/)[0].replace(/[^a-zA-Z]/g, '');
      if (!firstWord) return 'Unknown';
      return firstWord.charAt(0).toUpperCase() + firstWord.slice(1).toLowerCase();
    }

    const allMembers: any[] = [];
    let offset = 0;
    let hasMore = true;
    while (hasMore) {
      const batch = await Members.findAll({
        filters: { status: 'Approved' },
        limit: 2000,
        offset,
        fields: ['id', 'fullName', 'neighborhoodInBengaluru', 'bloodGroup', 'customResponses'],
      });
      allMembers.push(...batch.records);
      hasMore = batch.hasMore;
      offset += batch.records.length;
    }

    const members = allMembers
      .filter(m => normalizeZone(m.neighborhoodInBengaluru as string) === input.zone)
      .sort((a, b) => (a.fullName ?? '').localeCompare(b.fullName ?? ''))
      .map(m => ({
        id: m.id,
        fullName: m.fullName ?? '',
        neighborhood: (m.neighborhoodInBengaluru as string) ?? '',
        bloodGroup: (m.bloodGroup as string) ?? (() => { try { const cr = JSON.parse(m.customResponses || '{}'); return cr.bloodGroup ?? ''; } catch { return ''; } })(),

      }));

    return { members };
  },
});
