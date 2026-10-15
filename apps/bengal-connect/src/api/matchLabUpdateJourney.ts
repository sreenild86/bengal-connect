import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { requireEligible, side } from '../lib/matchLabServer';

export default createEndpoint({
  description: 'Updates an active match journey: wall consent, final decision, closing photo and note',
  authenticated: true,
  inputSchema: z.object({
    matchId: z.string(),
    wallConsent: z.boolean().optional(),
    finalDecision: z.enum(['Continue', 'Close']).optional(),
    closingPhotoUrl: z.string().optional(),
    closingNote: z.string().optional(),
  }),
  outputSchema: z.object({ status: z.string() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    const email = context.user.email;
    await requireEligible(email);
    const m = await zite.matchLabMatches.findOne({ id: input.matchId });
    const s = m ? side(m, email) : null;
    if (!m || !s) throw new ZiteError({ code: 'NOT_FOUND', message: 'Match not found' });
    if (!['Active', 'Continuing', 'Closed'].includes(m.status ?? '')) throw new ZiteError({ code: 'BAD_REQUEST', message: 'This match is not active' });

    const patch: Record<string, unknown> = {};
    if (input.wallConsent !== undefined) patch[s === 'A' ? 'memberAWallConsent' : 'memberBWallConsent'] = input.wallConsent;
    if (input.closingPhotoUrl !== undefined) patch.closingPhotoUrl = input.closingPhotoUrl || null;
    if (input.closingNote !== undefined) patch.closingNote = input.closingNote.slice(0, 1000) || null;

    let status = m.status ?? 'Active';
    if (input.finalDecision) {
      patch[s === 'A' ? 'memberAFinal' : 'memberBFinal'] = input.finalDecision;
      const other = s === 'A' ? m.memberBFinal : m.memberAFinal;
      if (input.finalDecision === 'Close' || other === 'Close') status = 'Closed';
      else if (other === 'Continue') status = 'Continuing';
      patch.status = status;
    }
    await zite.matchLabMatches.update({ id: m.id, record: patch });
    return { status };
  },
});
