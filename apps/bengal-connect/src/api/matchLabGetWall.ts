import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  description: 'Community wall of Fun Matches where both members consented to be shown',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    items: z.array(z.object({ id: z.string(), names: z.string(), status: z.string(), photoUrl: z.string(), note: z.string() })),
  }),
  execute: async ({ context }) => {
    await enrichCurrentUser(context);
    const member = await zite.members.findOne({ filters: { email: context.user.email } });
    if (member?.status !== 'Approved') throw new ZiteError({ code: 'FORBIDDEN', message: 'Members only' });
    const { records } = await zite.matchLabMatches.findAll({
      filters: { memberAWallConsent: true, memberBWallConsent: true }, limit: 200,
    });
    const shown = records.filter(m => ['Active', 'Continuing', 'Closed'].includes(m.status ?? ''));
    const emails = [...new Set(shown.flatMap(m => [m.memberAEmail ?? '', m.memberBEmail ?? '']))];
    const profiles = await Promise.all(emails.map(e => zite.matchLabProfiles.findOne({ filters: { memberEmail: e } })));
    const nameOf = new Map(emails.map((e, i) => [e, profiles[i]?.displayName ?? 'Member']));
    return {
      items: shown.map(m => ({
        id: m.id,
        names: `${nameOf.get(m.memberAEmail ?? '')} & ${nameOf.get(m.memberBEmail ?? '')}`,
        status: m.status ?? '',
        photoUrl: m.closingPhotoUrl ?? '',
        note: m.closingNote ?? '',
      })),
    };
  },
});
