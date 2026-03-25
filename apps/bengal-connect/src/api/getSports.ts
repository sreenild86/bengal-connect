import { z } from 'zod';
import { createEndpoint, Sports } from 'zite-integrations-backend-sdk';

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
    })),
  }),
  execute: async () => {
    const { records } = await Sports.findAll({ filters: { active: true }, limit: 100 });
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
        }))
        .sort((a, b) => a.sortOrder - b.sortOrder),
    };
  },
});
