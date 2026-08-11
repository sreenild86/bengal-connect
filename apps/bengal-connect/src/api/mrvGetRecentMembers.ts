import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { subMonths } from 'date-fns';

export default createEndpoint({
  description: 'Returns last 1 month approved members for MRV role holders',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    members: z.array(z.object({
      id: z.string(),
      fullName: z.string(),
      phone: z.string(),
      joinedAs: z.string(),
      registeredAt: z.string(),
    })),
  }),
  execute: async ({ context }) => {
    await enrichCurrentUser(context);

    const isAdmin = context.user.role === 'Admin' || context.user.role === 'Super Admin';
    const member = await zite.members.findOne({ filters: { email: context.user.email } });
    const roles = (member?.customRole ?? '').split(',').map(s => s.trim().toLowerCase());
    const isMRV = roles.some(r => r.includes('mrv'));
    if (!isAdmin && !isMRV) {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Access denied. MRV role required.' });
    }

    const oneMonthAgo = subMonths(new Date(), 1).toISOString();

    // Get approved members registered in the last 1 month
    const { records } = await zite.members.findAll({
      filters: {
        status: 'Approved',
      },
      limit: 2000,
    });

    // Filter to last 1 month by registeredAt
    const recentMembers = records
      .filter(m => {
        const regAt = m.registeredAt;
        if (!regAt) return false;
        return regAt >= oneMonthAgo;
      })
      .map(m => {
        let joinedAs = '';
        try {
          const parsed = JSON.parse(m.customResponses ?? '{}');
          joinedAs = parsed['joinedAs'] ?? '';
        } catch {}
        return {
          id: m.id,
          fullName: m.fullName ?? '',
          phone: m.phone ?? '',
          joinedAs,
          registeredAt: m.registeredAt ?? '',
        };
      })
      .sort((a, b) => b.registeredAt.localeCompare(a.registeredAt));

    return { members: recentMembers };
  },
});
