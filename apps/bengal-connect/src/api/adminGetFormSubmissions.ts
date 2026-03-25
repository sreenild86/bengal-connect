import { z } from 'zod';
import { createEndpoint, FormSubmissions, Forms, ZiteError } from 'zite-integrations-backend-sdk';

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
      submittedAt: z.string().optional(),
      status: z.string(),
    })),
    forms: z.array(z.object({
      id: z.string(),
      formName: z.string(),
    })),
    total: z.number(),
    hasMore: z.boolean(),
  }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });

    const filters: Record<string, unknown> = {};
    if (input.formId) filters.formId = input.formId;
    if (input.status && input.status !== 'all') filters.status = input.status;

    const { records, hasMore } = await FormSubmissions.findAll({
      filters,
      limit: input.limit ?? 100,
      offset: input.offset ?? 0,
    });

    const { records: formRecords } = await Forms.findAll({ limit: 100 });

    const submissions = records
      .sort((a, b) => new Date(b.submittedAt ?? 0).getTime() - new Date(a.submittedAt ?? 0).getTime())
      .map(s => ({
        id: s.id,
        formName: s.formName ?? 'Unknown Form',
        formId: s.formId ?? undefined,
        responses: s.responses ?? undefined,
        submittedByEmail: s.submittedByEmail ?? undefined,
        submittedAt: s.submittedAt ?? undefined,
        status: s.status ?? 'New',
      }));

    return {
      submissions,
      forms: formRecords.map(f => ({ id: f.id, formName: f.formName ?? 'Unnamed Form' })),
      total: records.length,
      hasMore,
    };
  },
});
