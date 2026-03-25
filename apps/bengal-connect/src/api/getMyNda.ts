import { z } from 'zod';
import { createEndpoint, NdaAgreements, SiteSettings, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    ndaContent: z.string(),
    agreement: z.object({
      id: z.string(),
      status: z.string(),
      dispatchedAt: z.string().optional(),
      signedAt: z.string().optional(),
      approvedAt: z.string().optional(),
    }).optional(),
  }),
  execute: async ({ context }) => {
    const email = context.user.email.toLowerCase();

    // Check if user has a pending NDA
    const { records } = await NdaAgreements.findAll({
      filters: { memberEmail: email },
      limit: 1,
    });

    if (records.length === 0) {
      return { ndaContent: '', agreement: undefined };
    }

    const agreement = records[0];

    // Get NDA content
    const settings = await SiteSettings.findOne({ filters: { settingKey: 'nda_content' } });

    return {
      ndaContent: settings?.settingValue ?? '',
      agreement: {
        id: agreement.id,
        status: agreement.status ?? 'Pending',
        dispatchedAt: agreement.dispatchedAt,
        signedAt: agreement.signedAt,
        approvedAt: agreement.approvedAt,
      },
    };
  },
});
