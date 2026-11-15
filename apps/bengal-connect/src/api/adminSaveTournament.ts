import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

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
    maxTeams: z.number().optional(),
    individualFee: z.number().optional(),
    teamFee: z.number().optional(),
    openToPublic: z.boolean().optional(),
    openToPublicTeams: z.boolean().optional(),
    teamOwnerFormId: z.string().optional(),
    publicIndividualFee: z.number().optional(),
    publicTeamFee: z.number().optional(),
    venue: z.string().optional(),
    startDate: z.string().optional(),
    endDate: z.string().optional(),
  }),
  outputSchema: z.object({ success: z.boolean(), id: z.string() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    const isAdmin = context.user.role === 'Admin' || context.user.role === 'Super Admin';
    // Check if user has a sport organiser role
    const member = await zite.members.findOne({ filters: { email: context.user.email } });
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
      maxTeams: input.maxTeams ?? 0,
      individualFee: input.individualFee ?? 0,
      teamFee: input.teamFee ?? 0,
      openToPublic: input.openToPublic ?? false,
      openToPublicTeams: input.openToPublicTeams ?? false,
      teamOwnerFormId: input.teamOwnerFormId ?? '',
      publicIndividualFee: input.publicIndividualFee ?? 0,
      publicTeamFee: input.publicTeamFee ?? 0,
      venue: input.venue ?? '',
      startDate: input.startDate || undefined,
      endDate: input.endDate || undefined,
      organiserEmail: context.user.email,
      organiserName: member?.fullName ?? context.user.firstName ?? context.user.email,
    };

    let id: string;
    if (input.id) {
      await zite.tournaments.update({ id: input.id, record });
      id = input.id;
    } else {
      const r = await zite.tournaments.create({ record });
      id = r.id;
    }

    // Log activity
    await zite.adminActivityLog.create({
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
