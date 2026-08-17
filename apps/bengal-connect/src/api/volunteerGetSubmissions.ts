import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  description: 'Volunteer: get form submissions for review (read-only, no delete)',
  authenticated: true,
  inputSchema: z.object({
    formId: z.string().optional(),
    status: z.enum(['New', 'Reviewed', 'all']).optional(),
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
    forms: z.array(z.object({ id: z.string(), formName: z.string() })),
    total: z.number(),
    volunteerName: z.string(),
  }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    // Allow Admins, Super Admins, or Volunteers
    const isAdminRole = context.user.role === 'Admin' || context.user.role === 'Super Admin';
    let volunteerName = [context.user.firstName, context.user.lastName].filter(Boolean).join(' ') || context.user.email;

    if (!isAdminRole) {
      // Check if user is a Volunteer via their member custom role
      const member = await zite.members.findOne({ filters: { email: context.user.email } });
      const customRoles = (member?.customRole ?? '').split(',').map(s => s.trim().toLowerCase());
      if (!customRoles.includes('volunteer')) {
        throw new ZiteError({ code: 'FORBIDDEN', message: 'Only Volunteers, Admins, or Super Admins can access this page' });
      }
      volunteerName = member?.fullName ?? volunteerName;
    }

    const filters: Record<string, unknown> = {};
    if (input.status && input.status !== 'all') filters.status = input.status;

    // Exclude Custom Page submissions and Event Registration form submissions
    const { records: pageConfigRecords } = await zite.pageConfigs.findAll({ limit: 500, fields: ['id'] });
    const pageConfigIds = pageConfigRecords.map(p => p.id);

    const { records: eventRegForms } = await zite.forms.findAll({ filters: { formType: 'Event Registration' }, limit: 500, fields: ['id'] });
    const eventRegFormIds = eventRegForms.map(f => f.id);

    const excludedFormIds = [...pageConfigIds, ...eventRegFormIds];

    if (input.formId) {
      filters.formId = input.formId;
    } else if (excludedFormIds.length > 0) {
      filters.formId = { notIn: excludedFormIds };
    }

    const [{ records }, { records: formRecords }, { records: members }] = await Promise.all([
      zite.formSubmissions.findAll({ filters, limit: 500 }),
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
      forms: formRecords
        .filter(f => !eventRegFormIds.includes(f.id))
        .map(f => ({ id: f.id, formName: f.formName ?? 'Unnamed Form' })),
      total: submissions.length,
      volunteerName,
    };
  },
});
