import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { isAdminRole } from '../lib/matchLabServer';

export default createEndpoint({
  description: 'Admin actions for Match Lab: review matches, manage prompts, update reports',
  authenticated: true,
  inputSchema: z.object({
    action: z.enum(['approveMatches', 'rejectMatches', 'closeMatch', 'savePrompt', 'deletePrompt', 'updateReport']),
    ids: z.array(z.string()).optional(),
    adminNote: z.string().optional(),
    prompt: z.object({ id: z.string().optional(), week: z.string(), title: z.string(), prompt: z.string(), active: z.boolean() }).optional(),
    reportStatus: z.string().optional(),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (!isAdminRole(context.user.role)) throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    const ids = input.ids ?? [];
    switch (input.action) {
      case 'approveMatches':
      case 'rejectMatches':
      case 'closeMatch': {
        const status = input.action === 'approveMatches' ? 'Shared' : input.action === 'rejectMatches' ? 'Admin Rejected' : 'Closed';
        await Promise.all(ids.map(id => zite.matchLabMatches.update({
          id, record: { status, ...(input.adminNote !== undefined ? { adminNote: input.adminNote } : {}) },
        })));
        break;
      }
      case 'savePrompt': {
        const p = input.prompt;
        if (!p?.title.trim() || !p.prompt.trim()) throw new ZiteError({ code: 'BAD_REQUEST', message: 'Title and prompt are required' });
        const record = { week: p.week, title: p.title.trim(), prompt: p.prompt.trim(), active: p.active };
        if (p.id) await zite.matchLabPrompts.update({ id: p.id, record });
        else await zite.matchLabPrompts.create({ record });
        break;
      }
      case 'deletePrompt':
        await Promise.all(ids.map(id => zite.matchLabPrompts.delete({ id })));
        break;
      case 'updateReport':
        await Promise.all(ids.map(id => zite.matchLabReports.update({ id, record: { status: input.reportStatus ?? 'Resolved' } })));
        break;
    }
    return { success: true };
  },
});
