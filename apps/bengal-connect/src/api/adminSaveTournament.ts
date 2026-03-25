import { z } from 'zod';
import { createEndpoint, Tournaments, Members, ZiteError, AdminActivityLog } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({
    id: z.string().optional(),
    tournamentName: z.string(),
    sportId: z.string(),
    year: z.number(),
    month: z.string(),
    status: z.string().optional(),
    description: z.string().optional(),
    maxParticipants: z.number().optional(),
    venue: z.string().optional(),
    startDate: z.string().optional(),
    endDate: z.string().optional(),
  }),
  outputSchema: z.object({ success: z.boolean(), id: z.string() }),
  execute: async ({ input, context }) => {
    const isAdmin = context.user.role === 'Admin' || context.user.role === 'Super Admin';
    // Check if user has a sport organiser role
    const member = await Members.findOne({ filters: { email: context.user.email } });
    const customRoles = member?.customRole ? member.customRole.split(',').map(s => s.trim()).filter(Boolean) : [];
    const isOrganiser = customRoles.some(r => r.toLowerCase().includes('organiser') || r.toLowerCase().includes('organizer') || r.toUpperCase().includes('TO'));
    if (!isAdmin && !isOrganiser) throw new ZiteError({ code: 'FORBIDDEN', message: 'Only admins or sport organisers can manage tournaments.' });

    const record: Record<string, unknown> = {
      tournamentName: input.tournamentName,
      sport: input.sportId,
      year: input.year,
      month: input.month,
      status: input.status ?? 'Draft',
      description: input.description ?? '',
      maxParticipants: input.maxParticipants ?? 0,
      venue: input.venue ?? '',
      startDate: input.startDate || undefined,
      endDate: input.endDate || undefined,
      organiserEmail: context.user.email,
      organiserName: member?.fullName ?? context.user.firstName ?? context.user.email,
    };

    let id: string;
    if (input.id) {
      await Tournaments.update({ id: input.id, record });
      id = input.id;
    } else {
      const r = await Tournaments.create({ record });
      id = r.id;
    }

    // Log activity
    await AdminActivityLog.create({
      record: {
        action: input.id ? 'Updated Tournament' : 'Created Tournament',
        details: `${input.tournamentName} (${input.month} ${input.year})`,
        actorEmail: context.user.email,
        actorName: member?.fullName ?? context.user.email,
        actorRole: context.user.role ?? '',
        targetType: 'Tournament',
        targetName: input.tournamentName,
        performedAt: new Date().toISOString(),
      },
    });

    return { success: true, id };
  },
});
