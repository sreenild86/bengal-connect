import { z } from 'zod';
import { createEndpoint, BudgetExpenses, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  description: 'Create or update a budget/expense record (admin only)',
  inputSchema: z.object({
    id: z.string().optional(),
    title: z.string().min(1),
    description: z.string().optional(),
    amount: z.number().min(0),
    type: z.enum(['Budget', 'Expense']),
    category: z.string().optional(),
    relatedTo: z.string().optional(),
    referenceName: z.string().optional(),
    date: z.string().optional(),
    status: z.string().optional(),
  }),
  outputSchema: z.object({ success: z.boolean(), id: z.string() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Only admins can manage budget' });
    }
    const record: any = {
      title: input.title,
      description: input.description || '',
      amount: input.amount,
      type: input.type,
      category: input.category || '',
      relatedTo: input.relatedTo || '',
      referenceName: input.referenceName || '',
      date: input.date || '',
      status: input.status || 'Planned',
    };
    if (input.id) {
      await BudgetExpenses.update({ id: input.id, record });
      return { success: true, id: input.id };
    }
    const created = await BudgetExpenses.create({ record });
    return { success: true, id: created.id };
  },
});
