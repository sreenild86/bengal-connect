import { z } from 'zod';
import { createEndpoint, Sports, Members, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({ sportId: z.string() }),
  outputSchema: z.object({
    rules: z.string(),
    rulesStatus: z.string(),
    rulesUpdatedBy: z.string(),
  }),
  execute: async ({ input, context }) => {
    const isAdmin = context.user.role === 'Admin' || context.user.role === 'Super Admin';
    const member = await Members.findOne({ filters: { email: context.user.email } });
    const customRoles = member?.customRole ? member.customRole.split(',').map(s => s.trim()).filter(Boolean) : [];
    const isOrganiser = customRoles.some(r => r.toLowerCase().includes('organiser') || r.toLowerCase().includes('organizer') || r.toUpperCase().includes('TO'));
    if (!isAdmin && !isOrganiser) throw new ZiteError({ code: 'FORBIDDEN', message: 'Access denied.' });

    const sport = await Sports.findOne({ id: input.sportId });
    if (!sport) throw new ZiteError({ code: 'NOT_FOUND', message: 'Sport not found.' });

    return {
      rules: sport.rules ?? '',
      rulesStatus: sport.rulesStatus ?? 'Draft',
      rulesUpdatedBy: sport.rulesUpdatedBy ?? '',
    };
  },
});
