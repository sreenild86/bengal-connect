import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  description: 'Get form submissions made by the currently logged-in member with server-side pagination',
  authenticated: true,
  inputSchema: z.object({
    page: z.number().int().min(1).default(1).optional(),
    pageSize: z.number().int().min(5).max(100).default(25).optional(),
    search: z.string().optional(),
  }),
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
    total: z.number(),
    page: z.number(),
    pageSize: z.number(),
    totalPages: z.number(),
  }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    const { email, id: userId } = context.user;
    const page = input.page ?? 1;
    const pageSize = input.pageSize ?? 25;
    const search = (input.search ?? '').trim().toLowerCase();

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

    let submissions = all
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

    if (search) {
      submissions = submissions.filter(s =>
        s.formName.toLowerCase().includes(search) ||
        (s.responses ?? '').toLowerCase().includes(search) ||
        s.status.toLowerCase().includes(search)
      );
    }

    const total = submissions.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * pageSize;
    const paged = submissions.slice(start, start + pageSize);

    return { submissions: paged, reviewedCount, total, page: safePage, pageSize, totalPages };
  },
});
