import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { paginateAll } from '../lib/dbHelpers';

export default createEndpoint({
  description: 'Get form submissions with server-side pagination, search and filters (admin only)',
  authenticated: true,
  inputSchema: z.object({
    formId: z.string().optional(),
    status: z.enum(['New', 'Reviewed', 'all']).optional(),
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
      submittedByEmail: z.string().optional(),
      submittedByName: z.string().optional(),
      submittedAt: z.string().optional(),
      reviewedAt: z.string().optional(),
      status: z.string(),
      adminNote: z.string().optional(),
    })),
    forms: z.array(z.object({
      id: z.string(),
      formName: z.string(),
    })),
    total: z.number(),
    page: z.number(),
    pageSize: z.number(),
    totalPages: z.number(),
  }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });

    const page = input.page ?? 1;
    const pageSize = input.pageSize ?? 25;
    const search = (input.search ?? '').trim().toLowerCase();

    const filters: Record<string, unknown> = {};
    if (input.status && input.status !== 'all') filters.status = input.status;

    // Fetch PageConfig IDs to exclude Custom Page submissions
    const { records: pageConfigRecords } = await zite.pageConfigs.findAll({ limit: 500, fields: ['id'] });
    const pageConfigIds = pageConfigRecords.map(p => p.id);

    // Fetch Event Registration form IDs to exclude from submissions
    const { records: eventRegForms } = await zite.forms.findAll({ filters: { formType: 'Event Registration' }, limit: 500, fields: ['id'] });
    const eventRegFormIds = eventRegForms.map(f => f.id);

    const excludedFormIds = [...pageConfigIds, ...eventRegFormIds];

    if (input.formId) {
      filters.formId = input.formId;
    } else if (excludedFormIds.length > 0) {
      filters.formId = { notIn: excludedFormIds };
    }

    const [allRecords, { records: formRecords }, { records: members }] = await Promise.all([
      paginateAll(({ offset, limit }) =>
        zite.formSubmissions.findAll({ filters, limit, offset })
      ),
      zite.forms.findAll({ limit: 100 }),
      zite.members.findAll({ limit: 2000, fields: ['email', 'fullName'] }),
    ]);

    const memberMap = new Map(members.map(m => [m.email?.toLowerCase(), m.fullName]));

    let submissions = allRecords
      .sort((a, b) => new Date(b.submittedAt ?? 0).getTime() - new Date(a.submittedAt ?? 0).getTime())
      .map(s => ({
        id: s.id,
        formName: s.formName ?? 'Unknown Form',
        formId: s.formId ?? undefined,
        responses: s.responses ?? undefined,
        submittedByEmail: s.submittedByEmail ?? undefined,
        submittedByName: s.submittedByEmail
          ? (memberMap.get(s.submittedByEmail.toLowerCase()) ?? undefined)
          : undefined,
        submittedAt: s.submittedAt ?? undefined,
        reviewedAt: s.reviewedAt ?? undefined,
        status: s.status ?? 'New',
        adminNote: s.adminNote ?? undefined,
      }));

    if (search) {
      submissions = submissions.filter(s =>
        (s.formName ?? '').toLowerCase().includes(search) ||
        (s.submittedByEmail ?? '').toLowerCase().includes(search) ||
        (s.submittedByName ?? '').toLowerCase().includes(search) ||
        (s.responses ?? '').toLowerCase().includes(search)
      );
    }

    const total = submissions.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * pageSize;
    const paged = submissions.slice(start, start + pageSize);

    return {
      submissions: paged,
      forms: formRecords
        .filter(f => !eventRegFormIds.includes(f.id))
        .map(f => ({ id: f.id, formName: f.formName ?? 'Unnamed Form' })),
      total,
      page: safePage,
      pageSize,
      totalPages,
    };
  },
});
