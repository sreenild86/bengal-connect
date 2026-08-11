import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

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
    await enrichCurrentUser(context);
    const email = context.user.email.toLowerCase();

    // Check if user has a pending NDA
    const { records } = await zite.ndaAgreements.findAll({
      filters: { memberEmail: email },
      limit: 1,
    });

    if (records.length === 0) {
      return { ndaContent: '', agreement: undefined };
    }

    const agreement = records[0];

    // Get NDA content
    const settings = await zite.siteSettings.findOne({ filters: { settingKey: 'nda_content' } });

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
