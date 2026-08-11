import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  authenticated: true,
  description: 'Search approved members by profession — returns names only, no contact info',
  inputSchema: z.object({
    query: z.string().min(1).max(100),
  }),
  outputSchema: z.object({
    members: z.array(z.object({
      id: z.string(),
      fullName: z.string(),
      location: z.string(),
    })),
  }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    // Only approved members (non-admin) can use this
    const userRole = context.user.role ?? '';
    if (userRole !== 'Member' && userRole !== 'Admin' && userRole !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Members only' });
    }

    const q = input.query.trim();
    const { records } = await zite.members.findAll({
      filters: { status: 'Approved', profession: { contains: q } },
      limit: 20,
      fields: ['fullName', 'profession', 'email', 'neighborhoodInBengaluru', 'hometown'],
    });

    // Exclude the requester themselves
    const filtered = records.filter(m => m.email?.toLowerCase() !== context.user.email.toLowerCase());

    return {
      members: filtered.map(m => ({
        id: m.id,
        fullName: m.fullName ?? '—',
        location: [m.neighborhoodInBengaluru, m.hometown].filter(Boolean).join(', ') || '—',
      })),
    };
  },
});
