import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  description: 'Create or update a form definition',
  authenticated: true,
  inputSchema: z.object({
    id: z.string().optional(),
    formName: z.string(),
    description: z.string().optional(),
    formType: z.enum(['Member Registration', 'Event Registration', 'Custom', 'Tournament Registration', 'Team Owner Registration']),
    active: z.boolean().optional(),
    submitLabel: z.string().optional(),
    visibility: z.enum(['Public', 'Members Only', 'Draft']).optional(),
    linkedEventId: z.string().optional(),
    maxSubmissions: z.number().nullable().optional(),
    feeAmount: z.number().nullable().optional(),
    paymentQrUrl: z.string().optional(),
    paymentUpiId: z.string().optional(),
  }),
  outputSchema: z.object({ success: z.boolean(), id: z.string() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    const record: any = {
      formName: input.formName,
      description: input.description ?? '',
      formType: input.formType,
      active: input.active ?? true,
      submitLabel: input.submitLabel ?? '',
      visibility: input.visibility ?? 'Public',
      linkedEvent: input.linkedEventId || null,
    };
    if (input.maxSubmissions !== undefined) record.maxSubmissions = input.maxSubmissions || null;
    if (input.feeAmount !== undefined) record.feeAmount = input.feeAmount || null;
    if (input.paymentQrUrl !== undefined) record.paymentQrUrl = input.paymentQrUrl || null;
    if (input.paymentUpiId !== undefined) record.paymentUpiId = input.paymentUpiId;
    if (input.id) {
      await zite.forms.update({ id: input.id, record });
      return { success: true, id: input.id };
    }
    const created = await zite.forms.create({ record });
    return { success: true, id: created.id };
  },
});
