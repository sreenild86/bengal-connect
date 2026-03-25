import { z } from 'zod';
import { createEndpoint, BudgetExpenses, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  description: 'Delete a budget/expense record (admin only)',
  inputSchema: z.object({ id: z.string() }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Only admins can delete budget items' });
    }
    await BudgetExpenses.delete({ id: input.id });
    return { success: true };
  },
});
