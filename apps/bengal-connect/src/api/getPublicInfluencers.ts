import { z } from 'zod';
import { createEndpoint, InfluencerRequests, Members, Users } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  inputSchema: z.object({}),
  outputSchema: z.object({
    influencers: z.array(z.object({
      id: z.string(),
      memberName: z.string(),
      instagramLink: z.string(),
      youtubeLink: z.string(),
      profilePhotoUrl: z.string(),
      isAdmin: z.boolean(),
    })),
  }),
  execute: async () => {
    const [{ records }, { records: adminUsers }, { records: members }] = await Promise.all([
      InfluencerRequests.findAll({ filters: { status: 'Approved' } }),
      Users.findAll({ filters: { role: { in: ['Admin', 'Super Admin'] } }, fields: ['email'] }),
      Members.findAll({ filters: { status: 'Approved' }, fields: ['email', 'profilePhoto'], limit: 2000 }),
    ]);

    const adminEmails = new Set(adminUsers.map(u => (u.email ?? '').toLowerCase()));

    // Build email -> profile photo URL map from approved Members only
    const approvedEmails = new Set<string>();
    const emailToPhoto = new Map<string, string>();
    for (const m of members) {
      const email = (m.email ?? '').toLowerCase();
      if (email) approvedEmails.add(email);
      const photoUrl = m.profilePhoto?.[0]?.url;
      if (email && photoUrl) {
        emailToPhoto.set(email, photoUrl);
      }
    }

    const influencers = records
      .filter(r => {
        // Only show influencers whose membership is also Approved
        const email = (r.memberEmail ?? '').toLowerCase();
        if (!approvedEmails.has(email)) return false;
        return (r.instagramLink && r.instagramLink.trim() !== '') || (r.youTubeLink && r.youTubeLink.trim() !== '');
      })
      .map(r => {
        const memberEmail = (r.memberEmail ?? '').toLowerCase();
        // Use live profile photo from Members table, fall back to stored URL
        const livePhoto = emailToPhoto.get(memberEmail);
        return {
          id: r.id,
          memberName: r.memberName ?? 'Unknown',
          instagramLink: r.instagramLink ?? '',
          youtubeLink: r.youTubeLink ?? '',
          profilePhotoUrl: livePhoto || r.profilePhotoUrl || '',
          isAdmin: adminEmails.has(memberEmail),
        };
      })
      .sort((a, b) => (a.isAdmin === b.isAdmin ? 0 : a.isAdmin ? -1 : 1));

    return { influencers };
  },
});
