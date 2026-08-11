import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  authenticated: true,
  description: 'Get logged-in member\'s contact requests with their status and admin notes',
  inputSchema: z.object({}),
  outputSchema: z.object({
    requests: z.array(z.object({
      id: z.string(),
      targetMemberName: z.string(),
      targetProfession: z.string(),
      reason: z.string(),
      status: z.string(),
      adminNotes: z.string(),
      requestedAt: z.string(),
    })),
  }),
  execute: async ({ context }) => {
    await enrichCurrentUser(context);
    const { records } = await zite.contactRequests.findAll({
      filters: { requesterEmail: context.user.email },
      limit: 50,
    });

    // Sort newest first
    const sorted = records.sort((a, b) =>
      new Date(b.requestedAt ?? '').getTime() - new Date(a.requestedAt ?? '').getTime()
    );

    return {
      requests: sorted.map(r => ({
        id: r.id,
        targetMemberName: r.targetMemberName ?? '—',
        targetProfession: r.targetProfession ?? '—',
        reason: r.reason ?? '',
        status: r.status ?? 'Pending',
        adminNotes: r.adminNotes ?? '',
        requestedAt: r.requestedAt ?? '',
      })),
    };
  },
});
