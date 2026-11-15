import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  inputSchema: z.object({}),
  outputSchema: z.object({
    sports: z.array(z.object({
      id: z.string(),
      sportName: z.string(),
      emoji: z.string(),
      active: z.boolean(),
      sortOrder: z.number(),
      rules: z.string(),
      rulesStatus: z.string(),
      paymentQrUrl: z.string(),
      paymentUpiId: z.string(),
    })),
  }),
  execute: async () => {
    const { records } = await zite.sports.findAll({ filters: { active: true }, limit: 100 });
    return {
      sports: records
        .map(r => ({
          id: r.id,
          sportName: r.sportName ?? '',
          emoji: r.emoji ?? '🏅',
          active: r.active ?? true,
          sortOrder: r.sortOrder ?? 0,
          rules: r.rulesStatus === 'Approved' ? (r.rules ?? '') : '',
          rulesStatus: r.rulesStatus ?? 'Draft',
          paymentQrUrl: r.paymentQrUrl ?? '',
          paymentUpiId: r.paymentUpiId ?? '',
        }))
        .sort((a, b) => a.sortOrder - b.sortOrder),
    };
  },
});
