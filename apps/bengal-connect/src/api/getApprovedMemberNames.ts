import { z } from 'zod';
import { createEndpoint, Members } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Get list of approved member names for form dropdowns',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    members: z.array(z.object({
      id: z.string(),
      fullName: z.string(),
    })),
  }),
  execute: async () => {
    const result = await Members.findAll({
      filters: { status: 'Approved' },
      fields: ['id', 'fullName'],
      limit: 500,
    });
    return {
      members: result.records
        .filter(m => m.fullName)
        .sort((a, b) => (a.fullName ?? '').localeCompare(b.fullName ?? ''))
        .map(m => ({ id: m.id, fullName: m.fullName! })),
    };
  },
});
