import { z } from 'zod';
import { createEndpoint, FormSubmissions, Members, AdminActivityLog, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Volunteer: send a note/feedback on a form submission and auto-mark as reviewed',
  authenticated: true,
  inputSchema: z.object({
    id: z.string(),
    note: z.string().min(1),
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
        throw new ZiteError({ code: 'FORBIDDEN', message: 'Only Volunteers can send notes' });
      }
      actorName = member?.fullName ?? actorName;
      actorRole = 'Volunteer';
    }

    const existing = await FormSubmissions.findOne({ id: input.id });
    if (!existing) throw new ZiteError({ code: 'NOT_FOUND', message: 'Submission not found' });

    const now = new Date().toISOString();
    const record: Record<string, unknown> = {
      adminNote: input.note,
      noteUpdatedAt: now,
    };
    if (existing.status !== 'Reviewed') {
      record.status = 'Reviewed';
      record.reviewedAt = now;
    }

    await FormSubmissions.update({ id: input.id, record });

    // Log activity
    await AdminActivityLog.create({
      record: {
        action: 'Note Sent',
        actorName,
        actorEmail: context.user.email,
        actorRole,
        targetType: 'Form Submission',
        targetName: existing.formName ?? 'Unknown Form',
        details: `Sent note on submission by ${existing.submittedByEmail ?? 'unknown'}: "${input.note.slice(0, 100)}"`,
        performedAt: now,
      },
    });

    return { success: true };
  },
});
