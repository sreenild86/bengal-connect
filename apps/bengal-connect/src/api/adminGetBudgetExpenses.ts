import { z } from 'zod';
import { createEndpoint, BudgetExpenses, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  description: 'Get budget and expense records, optionally filtered by relatedTo',
  inputSchema: z.object({
    relatedTo: z.enum(['event', 'sports', 'general', 'all']).optional(),
    referenceName: z.string().optional(),
  }),
  outputSchema: z.object({
    items: z.array(z.object({
      id: z.string(),
      title: z.string(),
      description: z.string(),
      amount: z.number(),
      type: z.string(),
      category: z.string(),
      relatedTo: z.string(),
      referenceName: z.string(),
      date: z.string(),
      status: z.string(),
      createdAt: z.string(),
    })),
    summary: z.object({
      totalBudget: z.number(),
      totalExpenses: z.number(),
      balance: z.number(),
    }),
  }),
  execute: async ({ input }) => {
    const filters: any = {};
    if (input.relatedTo && input.relatedTo !== 'all') {
      const map: Record<string, string> = { event: 'Event', sports: 'Sports / Tournament', general: 'General' };
      filters.relatedTo = map[input.relatedTo];
    }
    if (input.referenceName) {
      filters.referenceName = input.referenceName;
    }
    const { records } = await BudgetExpenses.findAll({ filters, limit: 500 });

    const items = records.map(r => ({
      id: r.id,
      title: r.title || '',
      description: r.description || '',
      amount: r.amount || 0,
      type: r.type || '',
      category: r.category || '',
      relatedTo: r.relatedTo || '',
      referenceName: r.referenceName || '',
      date: r.date || '',
      status: r.status || '',
      createdAt: r.createdAt || '',
    }));

    // Sort by date desc
    items.sort((a, b) => (b.date || b.createdAt).localeCompare(a.date || a.createdAt));

    const totalBudget = items.filter(i => i.type === 'Budget').reduce((s, i) => s + i.amount, 0);
    const totalExpenses = items.filter(i => i.type === 'Expense').reduce((s, i) => s + i.amount, 0);

    return { items, summary: { totalBudget, totalExpenses, balance: totalBudget - totalExpenses } };
  },
});
