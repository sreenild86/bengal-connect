import { z } from 'zod';
import { createEndpoint, Members, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  description: 'Get approved BBB members who have special tags assigned, plus all approved members for tag assignment',
  inputSchema: z.object({
    tagFilter: z.string().optional(), // filter by a specific tag, or 'all'
  }),
  outputSchema: z.object({
    taggedMembers: z.array(z.object({
      id: z.string(),
      name: z.string(),
      email: z.string(),
      phone: z.string(),
      tags: z.array(z.string()),
      profilePhoto: z.string(),
    })),
    allApprovedMembers: z.array(z.object({
      id: z.string(),
      name: z.string(),
      email: z.string(),
      phone: z.string(),
      tags: z.array(z.string()),
    })),
    availableTags: z.array(z.string()),
  }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Super Admin only' });
    }

    const availableTags = [
      'Cricket Champions',
      'Cricket Runners',
      'Badminton Finalists',
      'Event Performers',
    ];

    // Fetch all approved members
    const { records: allMembers } = await Members.findAll({
      filters: { status: 'Approved' },
      limit: 2000,
      fields: ['fullName', 'email', 'phone', 'specialTags', 'profilePhoto'],
    });

    // Tagged members = those with at least one specialTag
    let taggedMembers = allMembers.filter(m => m.specialTags && m.specialTags.length > 0);

    // Apply tag filter
    if (input.tagFilter && input.tagFilter !== 'all') {
      taggedMembers = taggedMembers.filter(m =>
        m.specialTags?.includes(input.tagFilter!)
      );
    }

    return {
      taggedMembers: taggedMembers.map(m => ({
        id: m.id,
        name: m.fullName ?? '',
        email: m.email ?? '',
        phone: m.phone ?? '',
        tags: m.specialTags ?? [],
        profilePhoto: m.profilePhoto?.[0]?.url ?? '',
      })),
      allApprovedMembers: allMembers.map(m => ({
        id: m.id,
        name: m.fullName ?? '',
        email: m.email ?? '',
        phone: m.phone ?? '',
        tags: m.specialTags ?? [],
      })),
      availableTags,
    };
  },
});
