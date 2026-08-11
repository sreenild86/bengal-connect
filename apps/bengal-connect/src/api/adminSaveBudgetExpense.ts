import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  authenticated: true,
  description: 'Create or update a budget/expense record. Organisers submit entries as Pending Approval; Admins can create pre-approved entries.',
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
  outputSchema: z.object({ success: z.boolean(), id: z.string(), approvalStatus: z.string() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    const isAdmin = context.user.role === 'Admin' || context.user.role === 'Super Admin';
    const submitterName = [context.user.firstName, context.user.lastName].filter(Boolean).join(' ') || context.user.email;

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
      // Editing — non-admins can only edit their own pending entries
      if (!isAdmin) {
        const existing = await zite.budgetExpenses.findOne({ id: input.id });
        if (!existing) throw new ZiteError({ code: 'NOT_FOUND', message: 'Entry not found' });
        if (existing.submittedBy !== submitterName && existing.submittedBy !== context.user.email) {
          throw new ZiteError({ code: 'FORBIDDEN', message: 'You can only edit your own entries' });
        }
        if (existing.approvalStatus === 'Approved') {
          throw new ZiteError({ code: 'FORBIDDEN', message: 'Cannot edit an approved entry. Contact admin.' });
        }
        // Reset to pending on re-edit
        record.approvalStatus = 'Pending Approval';
        record.approvedBy = '';
        record.rejectionReason = '';
      }
      await zite.budgetExpenses.update({ id: input.id, record });
      return { success: true, id: input.id, approvalStatus: isAdmin ? (record.approvalStatus || 'Approved') : 'Pending Approval' };
    }

    // Creating new entry
    record.submittedBy = submitterName;
    if (isAdmin) {
      record.approvalStatus = 'Approved';
      record.approvedBy = submitterName;
    } else {
      record.approvalStatus = 'Pending Approval';
    }

    const created = await zite.budgetExpenses.create({ record });
    return { success: true, id: created.id, approvalStatus: record.approvalStatus };
  },
});
