import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  authenticated: true,
  description: 'Request admin permission to contact a member found via profession search',
  inputSchema: z.object({
    targetMemberId: z.string(),
    reason: z.string().min(5).max(500),
  }),
  outputSchema: z.object({ success: z.boolean(), message: z.string() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    const userRole = context.user.role ?? '';
    if (userRole !== 'Member' && userRole !== 'Admin' && userRole !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Members only' });
    }

    // Get target member info
    const target = await zite.members.findOne({ id: input.targetMemberId, fields: ['fullName', 'profession'] });
    if (!target) throw new ZiteError({ code: 'NOT_FOUND', message: 'Member not found' });

    // Get requester member info
    const requester = await zite.members.findOne({ filters: { email: context.user.email }, fields: ['fullName'] });

    // Check for existing pending request for same target
    const existing = await zite.contactRequests.findOne({
      filters: {
        requesterEmail: context.user.email,
        targetMemberId: input.targetMemberId,
        status: 'Pending',
      },
    });
    if (existing) {
      return { success: false, message: 'You already have a pending request for this member. Please wait for admin review.' };
    }

    await zite.contactRequests.create({
      record: {
        requesterName: requester?.fullName ?? context.user.firstName ?? context.user.email,
        requesterEmail: context.user.email,
        targetMemberName: target.fullName ?? '—',
        targetMemberId: input.targetMemberId,
        targetProfession: target.profession ?? '—',
        reason: input.reason,
        status: 'Pending',
      },
    });

    return { success: true, message: 'Your contact request has been submitted! An admin will review it and get back to you.' };
  },
});
