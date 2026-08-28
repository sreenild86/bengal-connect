import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  description: 'Gets approved social profiles for the public directory',
  inputSchema: z.object({
    viewerIsAuthenticated: z.boolean().optional(),
  }),
  outputSchema: z.object({
    influencers: z.array(z.object({
      id: z.string(),
      memberName: z.string(),
      instagramLink: z.string(),
      youtubeLink: z.string(),
      linkedinLink: z.string(),
      linkedinVisibility: z.string(),
      profilePhotoUrl: z.string(),
      isAdmin: z.boolean(),
    })),
  }),
  execute: async ({ input }) => {
    const [{ records }, { records: adminUsers }, { records: members }] = await Promise.all([
      zite.influencerRequests.findAll({ filters: { status: 'Approved' } }),
      zite.users.findAll({ filters: { role: { in: ['Admin', 'Super Admin'] } }, fields: ['email'] }),
      zite.members.findAll({ filters: { status: 'Approved' }, fields: ['email', 'profilePhoto'], limit: 2000 }),
    ]);

    const adminEmails = new Set(adminUsers.map(u => (u.email ?? '').toLowerCase()));

    const approvedEmails = new Set<string>();
    const emailToPhoto = new Map<string, string>();
    for (const m of members) {
      const email = (m.email ?? '').toLowerCase();
      if (email) approvedEmails.add(email);
      const photoUrl = m.profilePhoto?.[0]?.url;
      if (email && photoUrl) emailToPhoto.set(email, photoUrl);
    }

    const influencers = records
      .filter(r => {
        const email = (r.memberEmail ?? '').toLowerCase();
        if (!approvedEmails.has(email)) return false;
        return (r.instagramLink && r.instagramLink.trim() !== '') ||
               (r.youTubeLink && r.youTubeLink.trim() !== '') ||
               (r.linkedInLink && r.linkedInLink.trim() !== '');
      })
      .map(r => {
        const memberEmail = (r.memberEmail ?? '').toLowerCase();
        const livePhoto = emailToPhoto.get(memberEmail);
        return {
          id: r.id,
          memberName: r.memberName ?? 'Unknown',
          instagramLink: r.instagramLink ?? '',
          youtubeLink: r.youTubeLink ?? '',
          linkedinLink: r.linkedInLink ?? '',
          linkedinVisibility: r.linkedInVisibility ?? 'Members Only',
          profilePhotoUrl: livePhoto || r.profilePhotoUrl || '',
          isAdmin: adminEmails.has(memberEmail),
        };
      })
      .sort((a, b) => (a.isAdmin === b.isAdmin ? 0 : a.isAdmin ? -1 : 1));

    return { influencers };
  },
});
