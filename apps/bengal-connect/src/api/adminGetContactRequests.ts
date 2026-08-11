import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  authenticated: true,
  description: 'Get all contact requests (admin only)',
  inputSchema: z.object({}),
  outputSchema: z.object({
    requests: z.array(z.object({
      id: z.string(),
      requesterName: z.string(),
      requesterEmail: z.string(),
      targetMemberName: z.string(),
      targetProfession: z.string(),
      reason: z.string(),
      status: z.string(),
      adminNotes: z.string().optional(),
      requestedAt: z.string().optional(),
    })),
  }),
  execute: async ({ context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    }

    const { records } = await zite.contactRequests.findAll({ limit: 200 });

    return {
      requests: records.map(r => ({
        id: r.id,
        requesterName: r.requesterName ?? '—',
        requesterEmail: r.requesterEmail ?? '',
        targetMemberName: r.targetMemberName ?? '—',
        targetProfession: r.targetProfession ?? '—',
        reason: r.reason ?? '',
        status: r.status ?? 'Pending',
        adminNotes: r.adminNotes,
        requestedAt: r.requestedAt,
      })),
    };
  },
});
