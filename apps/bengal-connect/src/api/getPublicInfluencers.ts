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
    // Use SQL to join influencer requests with members so we aren't capped by findAll limits
    const result = await zite.sql({
      query: `
        SELECT
          ir.id,
          ir."memberName",
          ir."memberEmail",
          ir."instagramLink",
          ir."youTubeLink",
          ir."linkedInLink",
          ir."linkedInVisibility",
          ir."profilePhotoUrl",
          m."profilePhoto"
        FROM "InfluencerRequests" ir
        INNER JOIN "Members" m
          ON LOWER(m."email") = LOWER(ir."memberEmail")
          AND m."status" = 'Approved'
        WHERE ir."status" = 'Approved'
          AND (
            (ir."instagramLink" IS NOT NULL AND TRIM(ir."instagramLink") <> '')
            OR (ir."youTubeLink" IS NOT NULL AND TRIM(ir."youTubeLink") <> '')
            OR (ir."linkedInLink" IS NOT NULL AND TRIM(ir."linkedInLink") <> '')
          )
      `,
    });

    const { records: adminUsers } = await zite.users.findAll({
      filters: { role: { in: ['Admin', 'Super Admin'] } },
      fields: ['email'],
    });
    const adminEmails = new Set(adminUsers.map(u => (u.email ?? '').toLowerCase()));

    const influencers = result.rows
      .map((r: any) => {
        const memberEmail = (r.memberEmail ?? '').toLowerCase();
        // profilePhoto is stored as JSON array of attachments
        let livePhoto = '';
        try {
          const photos = typeof r.profilePhoto === 'string' ? JSON.parse(r.profilePhoto) : r.profilePhoto;
          if (Array.isArray(photos) && photos[0]?.url) livePhoto = photos[0].url;
        } catch {}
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
