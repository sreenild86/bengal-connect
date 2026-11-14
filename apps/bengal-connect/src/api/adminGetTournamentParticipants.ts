import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({ tournamentId: z.string() }),
  outputSchema: z.object({
    participants: z.array(z.object({
      id: z.string(), memberName: z.string(), memberEmail: z.string(),
      phone: z.string(), location: z.string(), status: z.string(),
      entryPassId: z.string(), assignedTeam: z.string(), registeredAt: z.string(),
      paymentScreenshotUrl: z.string(),
      playingPosition: z.string(),
      level: z.string(),
      registrationType: z.string(),
      teamName: z.string(),
      isGuest: z.boolean(),
      customResponses: z.record(z.string()),
      teamPlayers: z.array(z.object({ name: z.string(), phone: z.string(), position: z.string(), level: z.string() })),
    })),
  }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    const isAdmin = context.user.role === 'Admin' || context.user.role === 'Super Admin';
    const member = await zite.members.findOne({ filters: { email: context.user.email } });
    const customRoles = member?.customRole ? member.customRole.split(',').map(s => s.trim()).filter(Boolean) : [];
    const isOrganiser = customRoles.some(r => r.toLowerCase().includes('organiser') || r.toLowerCase().includes('organizer') || r.toUpperCase().includes('TO'));
    if (!isAdmin && !isOrganiser) throw new ZiteError({ code: 'FORBIDDEN', message: 'Access denied.' });

    // Organisers don't see rejected participants; admins see all
    const filters: Record<string, unknown> = { tournament: input.tournamentId };
    if (!isAdmin) {
      filters.status = { not: 'Rejected' };
    }
    const { records } = await zite.tournamentParticipants.findAll({
      filters, limit: 2000,
    });
    return {
      participants: records.map(r => ({
        id: r.id, memberName: r.memberName ?? '', memberEmail: r.memberEmail ?? '',
        phone: r.phone ?? '', location: r.location ?? '', status: r.status ?? 'Pending',
        entryPassId: r.entryPassId ?? '', assignedTeam: r.assignedTeam ?? '',
        registeredAt: r.registeredAt ?? '',
        paymentScreenshotUrl: r.paymentScreenshot?.[0]?.url ?? '',
        playingPosition: (r as any).playingPosition ?? '',
        level: (r as any).level ?? '',
        registrationType: r.registrationType ?? 'Individual',
        teamName: r.teamName ?? '',
        isGuest: !!r.isGuest,
        customResponses: (() => {
          try { return r.customResponses ? JSON.parse(r.customResponses) : {}; } catch { return {}; }
        })(),
        teamPlayers: (() => {
          try { return r.teamPlayers ? JSON.parse(r.teamPlayers) : []; } catch { return []; }
        })(),
      })),
    };
  },
});
