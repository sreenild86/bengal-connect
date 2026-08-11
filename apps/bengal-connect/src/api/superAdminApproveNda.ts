import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({
    agreementId: z.string(),
    action: z.enum(['approve', 'reject']),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Super Admin')
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Super Admin only' });

    const agreement = await zite.ndaAgreements.findOne({ id: input.agreementId });
    if (!agreement)
      throw new ZiteError({ code: 'NOT_FOUND', message: 'Agreement not found' });

    if (agreement.status !== 'Signed')
      throw new ZiteError({ code: 'BAD_REQUEST', message: 'Can only approve/reject signed agreements' });

    const now = new Date().toISOString();
    const approverName = context.user.firstName
      ? `${context.user.firstName} ${context.user.lastName ?? ''}`.trim()
      : context.user.email;

    if (input.action === 'approve') {
      // Update agreement status
      await zite.ndaAgreements.update({
        id: input.agreementId,
        record: { status: 'Approved', approvedAt: now, approvedBy: approverName },
      });

      // Auto-assign PDA role to member
      if (agreement.memberEmail) {
        const member = await zite.members.findOne({ filters: { email: agreement.memberEmail.toLowerCase() } });
        if (member) {
          const existingRoles = member.customRole
            ? member.customRole.split(',').map(s => s.trim()).filter(Boolean)
            : [];
          if (!existingRoles.some(r => r.toLowerCase() === 'pda')) {
            existingRoles.push('PDA');
            await zite.members.update({ id: member.id, record: { customRole: existingRoles.join(',') } });
          }
        }
      }
    } else {
      await zite.ndaAgreements.update({
        id: input.agreementId,
        record: { status: 'Rejected', approvedAt: now, approvedBy: approverName },
      });
    }

    return { success: true };
  },
});
