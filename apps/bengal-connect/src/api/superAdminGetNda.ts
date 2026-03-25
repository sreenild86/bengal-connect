import { z } from 'zod';
import { createEndpoint, NdaAgreements, SiteSettings, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    ndaContent: z.string(),
    agreements: z.array(z.object({
      id: z.string(),
      memberName: z.string(),
      memberEmail: z.string(),
      memberRole: z.string(),
      status: z.string(),
      dispatchedAt: z.string().optional(),
      signedAt: z.string().optional(),
      approvedAt: z.string().optional(),
      approvedBy: z.string().optional(),
    })),
  }),
  execute: async ({ context }) => {
    if (context.user.role !== 'Super Admin')
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Super Admin only' });

    // Get NDA content from site settings
    const settings = await SiteSettings.findOne({ filters: { settingKey: 'nda_content' } });
    const ndaContent = settings?.settingValue ?? '';

    // Get all NDA agreements
    const { records } = await NdaAgreements.findAll({ limit: 500 });

    // Sort: Signed first (needs approval), then Pending, then Approved, then Rejected
    const statusOrder: Record<string, number> = { Signed: 0, Pending: 1, Approved: 2, Rejected: 3 };
    const sorted = records.sort((a, b) => (statusOrder[a.status ?? ''] ?? 9) - (statusOrder[b.status ?? ''] ?? 9));

    return {
      ndaContent,
      agreements: sorted.map(r => ({
        id: r.id,
        memberName: r.memberName ?? '—',
        memberEmail: r.memberEmail ?? '',
        memberRole: r.memberRole ?? '',
        status: r.status ?? 'Pending',
        dispatchedAt: r.dispatchedAt,
        signedAt: r.signedAt,
        approvedAt: r.approvedAt,
        approvedBy: r.approvedBy,
      })),
    };
  },
});
