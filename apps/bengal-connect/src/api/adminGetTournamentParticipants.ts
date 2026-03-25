import { z } from 'zod';
import { createEndpoint, TournamentParticipants, Members, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({ tournamentId: z.string() }),
  outputSchema: z.object({
    participants: z.array(z.object({
      id: z.string(), memberName: z.string(), memberEmail: z.string(),
      phone: z.string(), location: z.string(), status: z.string(),
      entryPassId: z.string(), assignedTeam: z.string(), registeredAt: z.string(),
      paymentScreenshotUrl: z.string(),
    })),
  }),
  execute: async ({ input, context }) => {
    const isAdmin = context.user.role === 'Admin' || context.user.role === 'Super Admin';
    const member = await Members.findOne({ filters: { email: context.user.email } });
    const customRoles = member?.customRole ? member.customRole.split(',').map(s => s.trim()).filter(Boolean) : [];
    const isOrganiser = customRoles.some(r => r.toLowerCase().includes('organiser') || r.toLowerCase().includes('organizer') || r.toUpperCase().includes('TO'));
    if (!isAdmin && !isOrganiser) throw new ZiteError({ code: 'FORBIDDEN', message: 'Access denied.' });

    const { records } = await TournamentParticipants.findAll({
      filters: { tournament: input.tournamentId }, limit: 2000,
    });
    return {
      participants: records.map(r => ({
        id: r.id, memberName: r.memberName ?? '', memberEmail: r.memberEmail ?? '',
        phone: r.phone ?? '', location: r.location ?? '', status: r.status ?? 'Pending',
        entryPassId: r.entryPassId ?? '', assignedTeam: r.assignedTeam ?? '',
        registeredAt: r.registeredAt ?? '',
        paymentScreenshotUrl: r.paymentScreenshot?.[0]?.url ?? '',
      })),
    };
  },
});
