import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { requireEligible, side } from '../lib/matchLabServer';

export default createEndpoint({
  description: 'Lets a member privately report a safety concern about a match to admins',
  authenticated: true,
  inputSchema: z.object({ matchId: z.string(), reason: z.string(), details: z.string() }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    const email = context.user.email;
    await requireEligible(email);
    const m = await zite.matchLabMatches.findOne({ id: input.matchId });
    if (!m || !side(m, email)) throw new ZiteError({ code: 'NOT_FOUND', message: 'Match not found' });
    if (!input.reason.trim()) throw new ZiteError({ code: 'BAD_REQUEST', message: 'Choose a reason' });
    await zite.matchLabReports.create({
      record: { matchId: m.id, reporterEmail: email, reason: input.reason, details: input.details.slice(0, 2000), status: 'Open' },
    });
    return { success: true };
  },
});
