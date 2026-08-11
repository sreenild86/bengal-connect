import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({ tournamentId: z.string() }),
  outputSchema: z.object({
    csvData: z.string(),
    tournamentName: z.string(),
  }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    const isAdmin = context.user.role === 'Admin' || context.user.role === 'Super Admin';
    const member = await zite.members.findOne({ filters: { email: context.user.email } });
    const customRoles = member?.customRole ? member.customRole.split(',').map(s => s.trim()).filter(Boolean) : [];
    const isOrganiser = customRoles.some(r => r.toLowerCase().includes('organiser') || r.toLowerCase().includes('organizer') || r.toUpperCase().includes('TO'));
    if (!isAdmin && !isOrganiser) throw new ZiteError({ code: 'FORBIDDEN', message: 'Access denied.' });

    const tournament = await zite.tournaments.findOne({ id: input.tournamentId });
    if (!tournament) throw new ZiteError({ code: 'NOT_FOUND', message: 'Tournament not found.' });

    const { records } = await zite.tournamentParticipants.findAll({
      filters: { tournament: input.tournamentId },
      limit: 2000,
    });

    const escCsv = (v: string) => {
      if (v.includes(',') || v.includes('"') || v.includes('\n')) return `"${v.replace(/"/g, '""')}"`;
      return v;
    };

    const header = 'Name,Phone,Playing Position,Status,Entry Pass ID,Payment Screenshot URL';
    const rows = records.map(r => [
      escCsv(r.memberName ?? ''),
      escCsv(r.phone ?? ''),
      escCsv((r as any).playingPosition ?? ''),
      escCsv(r.status ?? ''),
      escCsv(r.entryPassId ?? ''),
      escCsv(r.paymentScreenshot?.[0]?.url ?? ''),
    ].join(','));

    return {
      csvData: [header, ...rows].join('\n'),
      tournamentName: tournament.tournamentName ?? 'tournament',
    };
  },
});
