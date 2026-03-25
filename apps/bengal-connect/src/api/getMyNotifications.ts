import { z } from 'zod';
import { createEndpoint, Stories, Media, Reactions, Comments, Members, FormSubmissions } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Get notification counts for the current user — reactions/comments on their content + today birthdays',
  authenticated: true,
  inputSchema: z.object({
    todayDate: z.string().optional(), // MM-DD local date from frontend
  }),
  outputSchema: z.object({
    storyLikes: z.number(),
    storyDislikes: z.number(),
    storyComments: z.number(),
    mediaLikes: z.number(),
    mediaDislikes: z.number(),
    mediaComments: z.number(),
    todayBirthdays: z.array(z.string()),
    reviewedSubmissions: z.number(),
    adminNotes: z.number(),
    total: z.number(),
  }),
  execute: async ({ input, context }) => {
    const { email, id: userId } = context.user;

    // Get member info to resolve uploadedBy key used in Media table
    const member = await Members.findOne({ filters: { email } });
    const uploadedByKey = member?.fullName || email;

    // Fetch user's stories and media IDs in parallel
    const [storiesResult, mediaResult] = await Promise.all([
      Stories.findAll({ filters: { authorUserId: userId }, limit: 200 }),
      Media.findAll({ filters: { uploadedBy: uploadedByKey }, limit: 200 }),
    ]);

    const storyIds = storiesResult.records.map(s => s.id);
    const mediaIds = mediaResult.records.map(m => m.id);

    let storyLikes = 0, storyDislikes = 0, storyComments = 0;
    let mediaLikes = 0, mediaDislikes = 0, mediaComments = 0;

    // Fetch story interactions
    if (storyIds.length > 0) {
      const [storyReactions, storyCommentsRes] = await Promise.all([
        Reactions.findAll({ filters: { targetType: 'Story', targetId: { in: storyIds } }, limit: 2000 }),
        Comments.findAll({ filters: { targetType: 'Story', targetId: { in: storyIds } }, limit: 500 }),
      ]);
      // Exclude self-reactions
      const othersReactions = storyReactions.records.filter(r => r.userId !== userId);
      storyLikes = othersReactions.filter(r => r.reaction === 'Like').length;
      storyDislikes = othersReactions.filter(r => r.reaction === 'Dislike').length;
      storyComments = storyCommentsRes.records.filter(c => c.authorId !== userId).length;
    }

    // Fetch media interactions
    if (mediaIds.length > 0) {
      const [mediaReactions, mediaCommentsRes] = await Promise.all([
        Reactions.findAll({ filters: { targetType: 'Gallery', targetId: { in: mediaIds } }, limit: 2000 }),
        Comments.findAll({ filters: { targetType: 'Gallery', targetId: { in: mediaIds } }, limit: 500 }),
      ]);
      const othersReactions = mediaReactions.records.filter(r => r.userId !== userId);
      mediaLikes = othersReactions.filter(r => r.reaction === 'Like').length;
      mediaDislikes = othersReactions.filter(r => r.reaction === 'Dislike').length;
      mediaComments = mediaCommentsRes.records.filter(c => c.authorId !== userId).length;
    }

    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

    // Recently reviewed form submissions (last 7 days) for this user
    const [byUserId, byEmail] = await Promise.all([
      userId ? FormSubmissions.findAll({ filters: { submittedByUserId: userId, status: 'Reviewed' }, limit: 100 }) : Promise.resolve({ records: [] }),
      FormSubmissions.findAll({ filters: { submittedByEmail: email, status: 'Reviewed' }, limit: 100 }),
    ]);
    const seen = new Set<string>();
    const allSubs = [...byUserId.records, ...byEmail.records].filter(r => {
      if (seen.has(r.id)) return false;
      seen.add(r.id);
      return true;
    });

    const reviewedSubmissions = allSubs.filter(r => r.reviewedAt && r.reviewedAt > sevenDaysAgo).length;

    // Admin notes sent/updated in last 7 days (covers both new notes and updates)
    const adminNotes = allSubs.filter(r => r.noteUpdatedAt && r.noteUpdatedAt > sevenDaysAgo).length;

    // Today's birthdays (other approved members only)
    let todayMM: string, todayDD: string;
    if (input.todayDate && /^\d{2}-\d{2}$/.test(input.todayDate)) {
      [todayMM, todayDD] = input.todayDate.split('-');
    } else {
      const now = new Date();
      todayMM = String(now.getUTCMonth() + 1).padStart(2, '0');
      todayDD = String(now.getUTCDate()).padStart(2, '0');
    }

    const { records: allMembers } = await Members.findAll({
      filters: { status: 'Approved' },
      limit: 2000,
    });

    const todayBirthdays: string[] = [];
    for (const m of allMembers) {
      if (!m.dateOfBirth || m.email === email) continue;
      try {
        const parts = m.dateOfBirth.split('-');
        if (parts[1] === todayMM && parts[2]?.slice(0, 2) === todayDD) {
          todayBirthdays.push(m.fullName?.split(' ')[0] ?? 'Member');
        }
      } catch {
        // ignore malformed dates
      }
    }

    const total =
      storyLikes + storyDislikes + storyComments +
      mediaLikes + mediaDislikes + mediaComments +
      todayBirthdays.length + reviewedSubmissions + adminNotes;

    return {
      storyLikes, storyDislikes, storyComments,
      mediaLikes, mediaDislikes, mediaComments,
      todayBirthdays,
      reviewedSubmissions,
      adminNotes,
      total,
    };
  },
});
