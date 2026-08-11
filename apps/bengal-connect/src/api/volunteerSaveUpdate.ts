import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  description: 'Create or update a volunteer update',
  authenticated: true,
  inputSchema: z.object({
    id: z.string().optional(),
    title: z.string().min(1),
    content: z.string().min(1),
    category: z.enum(['Event', 'Tournament', 'General']),
    relatedEventOrTournament: z.string().optional(),
    priority: z.enum(['Normal', 'Important', 'Urgent']),
  }),
  outputSchema: z.object({ success: z.boolean(), id: z.string() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    const isAdminRole = context.user.role === 'Admin' || context.user.role === 'Super Admin';
    let posterName = [context.user.firstName, context.user.lastName].filter(Boolean).join(' ') || context.user.email;

    if (!isAdminRole) {
      const member = await zite.members.findOne({ filters: { email: context.user.email } });
      const customRoles = (member?.customRole ?? '').split(',').map(s => s.trim().toLowerCase());
      if (!customRoles.includes('volunteer')) {
        throw new ZiteError({ code: 'FORBIDDEN', message: 'Only Volunteers can post updates' });
      }
      posterName = member?.fullName ?? posterName;
    }

    if (input.id) {
      // Only allow editing own updates (or admin)
      const existing = await zite.volunteerUpdates.findOne({ id: input.id });
      if (!existing) throw new ZiteError({ code: 'NOT_FOUND', message: 'Update not found' });
      if (!isAdminRole && existing.postedByEmail !== context.user.email) {
        throw new ZiteError({ code: 'FORBIDDEN', message: 'You can only edit your own updates' });
      }
      await zite.volunteerUpdates.update({
        id: input.id,
        record: {
          title: input.title,
          content: input.content,
          category: input.category,
          relatedEventOrTournament: input.relatedEventOrTournament ?? '',
          priority: input.priority,
        },
      });
      return { success: true, id: input.id };
    }

    const created = await zite.volunteerUpdates.create({
      record: {
        title: input.title,
        content: input.content,
        category: input.category,
        relatedEventOrTournament: input.relatedEventOrTournament ?? '',
        priority: input.priority,
        postedByName: posterName,
        postedByEmail: context.user.email,
      },
    });
    return { success: true, id: created.id };
  },
});
