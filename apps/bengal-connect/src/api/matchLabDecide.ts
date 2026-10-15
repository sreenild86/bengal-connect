import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { requireEligible, side } from '../lib/matchLabServer';

export default createEndpoint({
  description: 'Accept or reject a shared Match Lab match (rejection needs a reason)',
  authenticated: true,
  inputSchema: z.object({ matchId: z.string(), decision: z.enum(['Accepted', 'Rejected']), reason: z.string().optional() }),
  outputSchema: z.object({ status: z.string() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    const email = context.user.email;
    await requireEligible(email);
    const m = await zite.matchLabMatches.findOne({ id: input.matchId });
    const s = m ? side(m, email) : null;
    if (!m || !s) throw new ZiteError({ code: 'NOT_FOUND', message: 'Match not found' });
    if (m.status !== 'Shared') throw new ZiteError({ code: 'BAD_REQUEST', message: 'This match is no longer open for a decision' });
    if (input.decision === 'Rejected' && !input.reason?.trim()) throw new ZiteError({ code: 'BAD_REQUEST', message: 'Please share a reason' });

    const mine = input.decision;
    const theirs = (s === 'A' ? m.memberBDecision : m.memberADecision) ?? 'Pending';
    let status = 'Shared';
    if (mine === 'Rejected' || theirs === 'Rejected') status = 'Declined';
    else if (theirs === 'Accepted') status = 'Active';

    const patch: Record<string, unknown> = { status };
    patch[s === 'A' ? 'memberADecision' : 'memberBDecision'] = mine;
    patch[s === 'A' ? 'memberAReason' : 'memberBReason'] = mine === 'Rejected' ? input.reason!.trim() : null;
    if (status === 'Active') patch.activatedAt = new Date().toISOString();
    await zite.matchLabMatches.update({ id: m.id, record: patch });
    return { status };
  },
});
