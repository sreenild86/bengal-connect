import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({ agreementId: z.string() }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Super Admin')
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Super Admin only' });

    const agreement = await zite.ndaAgreements.findOne({ id: input.agreementId });
    if (!agreement)
      throw new ZiteError({ code: 'NOT_FOUND', message: 'Agreement not found' });

    // If the NDA was approved, remove PDA role from the member
    if (agreement.status === 'Approved' && agreement.memberEmail) {
      const member = await zite.members.findOne({ filters: { email: agreement.memberEmail.toLowerCase() } });
      if (member && member.customRole) {
        const roles = member.customRole.split(',').map(s => s.trim()).filter(Boolean);
        const filtered = roles.filter(r => r.toLowerCase() !== 'pda');
        if (filtered.length !== roles.length) {
          await zite.members.update({ id: member.id, record: { customRole: filtered.join(',') } });
        }
      }
    }

    await zite.ndaAgreements.delete({ id: input.agreementId });

    return { success: true };
  },
});
