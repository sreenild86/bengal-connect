import { z } from 'zod';
import { createEndpoint, BudgetExpenses, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  description: 'Delete a budget/expense record (admin only, or own pending entries)',
  inputSchema: z.object({ id: z.string() }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    const isAdmin = context.user.role === 'Admin' || context.user.role === 'Super Admin';
    if (!isAdmin) {
      const existing = await BudgetExpenses.findOne({ id: input.id });
      if (!existing) throw new ZiteError({ code: 'NOT_FOUND', message: 'Entry not found' });
      const submitterName = [context.user.firstName, context.user.lastName].filter(Boolean).join(' ') || context.user.email;
      if (existing.submittedBy !== submitterName && existing.submittedBy !== context.user.email) {
        throw new ZiteError({ code: 'FORBIDDEN', message: 'You can only delete your own entries' });
      }
      if (existing.approvalStatus === 'Approved') {
        throw new ZiteError({ code: 'FORBIDDEN', message: 'Cannot delete an approved entry' });
      }
    }
    await BudgetExpenses.delete({ id: input.id });
    return { success: true };
  },
});
