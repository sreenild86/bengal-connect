import { z } from 'zod';
import { createEndpoint, FormSubmissions, Members, AdminActivityLog, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Volunteer: mark a form submission as Reviewed or New (no delete)',
  authenticated: true,
  inputSchema: z.object({
    id: z.string(),
    status: z.enum(['New', 'Reviewed']),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    const isAdminRole = context.user.role === 'Admin' || context.user.role === 'Super Admin';
    let actorName = [context.user.firstName, context.user.lastName].filter(Boolean).join(' ') || context.user.email;
    let actorRole = context.user.role ?? 'Member';

    if (!isAdminRole) {
      const member = await Members.findOne({ filters: { email: context.user.email } });
      const customRoles = (member?.customRole ?? '').split(',').map(s => s.trim().toLowerCase());
      if (!customRoles.includes('volunteer')) {
        throw new ZiteError({ code: 'FORBIDDEN', message: 'Only Volunteers can update submission status' });
      }
      actorName = member?.fullName ?? actorName;
      actorRole = 'Volunteer';
    }

    const existing = await FormSubmissions.findOne({ id: input.id });
    if (!existing) throw new ZiteError({ code: 'NOT_FOUND', message: 'Submission not found' });

    const record: Record<string, unknown> = { status: input.status };
    if (input.status === 'Reviewed') {
      record.reviewedAt = new Date().toISOString();
    } else {
      record.reviewedAt = undefined;
    }

    await FormSubmissions.update({ id: input.id, record });

    // Log activity
    await AdminActivityLog.create({
      record: {
        action: `Submission ${input.status === 'Reviewed' ? 'Reviewed' : 'Reopened'}`,
        actorName,
        actorEmail: context.user.email,
        actorRole,
        targetType: 'Form Submission',
        targetName: existing.formName ?? 'Unknown Form',
        details: `Marked submission by ${existing.submittedByEmail ?? 'unknown'} as "${input.status}"`,
        performedAt: new Date().toISOString(),
      },
    });

    return { success: true };
  },
});
