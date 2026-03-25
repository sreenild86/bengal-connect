import { z } from 'zod';
import { createEndpoint, ContactRequests, ZiteError } from 'zite-integrations-backend-sdk';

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
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    }

    const { records } = await ContactRequests.findAll({ limit: 200 });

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
