import { z } from 'zod';
import { createEndpoint, Members } from 'zite-integrations-backend-sdk';
import { paginateAll } from '../lib/dbHelpers';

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
    // Paginate through all approved members (handles >2000)
    const allMembers = await paginateAll(({ offset, limit }) =>
      Members.findAll({
        filters: { status: 'Approved' },
        fields: ['id', 'fullName'],
        limit,
        offset,
      })
    );

    return {
      members: allMembers
        .filter(m => m.fullName)
        .sort((a, b) => (a.fullName ?? '').localeCompare(b.fullName ?? ''))
        .map(m => ({ id: m.id, fullName: m.fullName! })),
    };
  },
});
