import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';
import { requireOrganiser, assertTeamFree } from '../lib/teamOwners';

export default createEndpoint({
  description: 'Links a team owner application to a tournament team',
  authenticated: true,
  inputSchema: z.object({ submissionId: z.string(), tournamentId: z.string(), teamName: z.string() }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    await requireOrganiser(context);
    await assertTeamFree(input.submissionId, input.tournamentId, input.teamName);
    await zite.formSubmissions.update({
      id: input.submissionId,
      record: { ownedTeam: input.teamName || null, tournamentId: input.tournamentId },
    });
    return { success: true };
  },
});
