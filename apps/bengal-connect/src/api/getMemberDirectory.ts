import { z } from 'zod';
import { createEndpoint, Members } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  description: 'Returns approved members for the directory',
  inputSchema: z.object({
    search: z.string().optional(),
  }),
  outputSchema: z.object({
    members: z.array(z.object({
      id: z.string(),
      fullName: z.string(),
      hometown: z.string(),
      profession: z.string(),
      profilePhotoUrl: z.string(),
    })),
  }),
  execute: async ({ input }) => {
    const { records } = await Members.findAll({
      filters: { status: 'Approved' },
      limit: 500,
    });

    const search = input.search?.toLowerCase().trim() ?? '';

    const filtered = search
      ? records.filter(m =>
          (m.fullName ?? '').toLowerCase().includes(search) ||
          (m.hometown ?? '').toLowerCase().includes(search) ||
          (m.profession ?? '').toLowerCase().includes(search)
        )
      : records;

    return {
      members: filtered.map(m => ({
        id: m.id,
        fullName: m.fullName ?? '',
        hometown: m.hometown ?? '',
        profession: m.profession ?? '',
        profilePhotoUrl: m.profilePhoto?.[0]?.url ?? '',
      })),
    };
  },
});
