import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { paginateAll } from '../lib/dbHelpers';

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
    await enrichCurrentUser(context);
    const role = context.user.role;
    if (role !== 'Admin' && role !== 'Super Admin') {
      const member = await zite.members.findOne({ filters: { email: context.user.email, status: 'Approved' } });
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

    // Paginate through all approved members
    const allMembers = await paginateAll(({ offset, limit }) =>
      zite.members.findAll({
        filters: { status: 'Approved' },
        limit,
        offset,
        fields: ['id', 'fullName', 'neighborhoodInBengaluru', 'bloodGroup', 'customResponses'],
      })
    );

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
