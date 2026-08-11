import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  description: 'Get form submissions for admin review, optionally filtered by formId',
  authenticated: true,
  inputSchema: z.object({
    formId: z.string().optional(),
    status: z.enum(['New', 'Reviewed', 'all']).optional(),
    limit: z.number().optional(),
    offset: z.number().optional(),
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
    hasMore: z.boolean(),
  }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });

    const filters: Record<string, unknown> = {};
    if (input.status && input.status !== 'all') filters.status = input.status;

    // Fetch PageConfig IDs to exclude Custom Page submissions
    const { records: pageConfigRecords } = await zite.pageConfigs.findAll({ limit: 500, fields: ['id'] });
    const pageConfigIds = pageConfigRecords.map(p => p.id);

    if (input.formId) {
      // Specific form requested — use it directly (only from Forms table)
      filters.formId = input.formId;
    } else if (pageConfigIds.length > 0) {
      // Exclude any submission whose formId belongs to a Custom Page
      filters.formId = { notIn: pageConfigIds };
    }

    const [{ records, hasMore }, { records: formRecords }, { records: members }] = await Promise.all([
      zite.formSubmissions.findAll({ filters, limit: input.limit ?? 100, offset: input.offset ?? 0 }),
      zite.forms.findAll({ limit: 100 }),
      zite.members.findAll({ limit: 2000, fields: ['email', 'fullName'] }),
    ]);

    const memberMap = new Map(members.map(m => [m.email?.toLowerCase(), m.fullName]));

    const submissions = records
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

    return {
      submissions,
      forms: formRecords.map(f => ({ id: f.id, formName: f.formName ?? 'Unnamed Form' })),
      total: records.length,
      hasMore,
    };
  },
});
