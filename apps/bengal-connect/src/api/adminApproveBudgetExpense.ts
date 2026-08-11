import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  authenticated: true,
  description: 'Approve or reject a budget/expense entry (admin only)',
  inputSchema: z.object({
    id: z.string(),
    action: z.enum(['approve', 'reject']),
    rejectionReason: z.string().optional(),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Only admins can approve or reject entries' });
    }
    const approverName = [context.user.firstName, context.user.lastName].filter(Boolean).join(' ') || context.user.email;

    if (input.action === 'approve') {
      await zite.budgetExpenses.update({
        id: input.id,
        record: { approvalStatus: 'Approved', approvedBy: approverName, rejectionReason: '' },
      });
    } else {
      await zite.budgetExpenses.update({
        id: input.id,
        record: { approvalStatus: 'Rejected', approvedBy: '', rejectionReason: input.rejectionReason || '' },
      });
    }
    return { success: true };
  },
});
