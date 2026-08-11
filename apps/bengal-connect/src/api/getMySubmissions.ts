import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  description: 'Get form submissions made by the currently logged-in member',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    submissions: z.array(z.object({
      id: z.string(),
      formName: z.string(),
      formId: z.string().optional(),
      responses: z.string().optional(),
      submittedAt: z.string().optional(),
      reviewedAt: z.string().optional(),
      noteUpdatedAt: z.string().optional(),
      status: z.string(),
      adminNote: z.string().optional(),
    })),
    reviewedCount: z.number(),
  }),
  execute: async ({ context }) => {
    await enrichCurrentUser(context);
    const { email, id: userId } = context.user;

    // Fetch by userId (new submissions) and email (legacy/guest submissions)
    const [byUserId, byEmail] = await Promise.all([
      userId
        ? zite.formSubmissions.findAll({ filters: { submittedByUserId: userId }, limit: 200 })
        : Promise.resolve({ records: [] }),
      zite.formSubmissions.findAll({ filters: { submittedByEmail: email }, limit: 200 }),
    ]);

    // Merge and deduplicate by ID
    const seen = new Set<string>();
    const all = [...byUserId.records, ...byEmail.records].filter(r => {
      if (seen.has(r.id)) return false;
      seen.add(r.id);
      return true;
    });

    const submissions = all
      .sort((a, b) => new Date(b.submittedAt ?? 0).getTime() - new Date(a.submittedAt ?? 0).getTime())
      .map(s => ({
        id: s.id,
        formName: s.formName ?? 'Unknown Form',
        formId: s.formId ?? undefined,
        responses: s.responses ?? undefined,
        submittedAt: s.submittedAt ?? undefined,
        reviewedAt: s.reviewedAt ?? undefined,
        noteUpdatedAt: s.noteUpdatedAt ?? undefined,
        status: s.status ?? 'New',
        adminNote: s.adminNote ?? undefined,
      }));

    const reviewedCount = submissions.filter(s => s.status === 'Reviewed').length;

    return { submissions, reviewedCount };
  },
});
