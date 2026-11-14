import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { checkCapacity, newEntryPassId, teamPlayerSchema } from '../lib/tournamentReg';

const PHONE = /^(\+91|0)?[6-9][0-9]{9}$/;

export default createEndpoint({
  description: 'Registers a non-member team for a tournament (team registration only)',
  inputSchema: z.object({
    tournamentId: z.string(),
    teamName: z.string().min(1).max(100),
    captainName: z.string().min(1).max(100),
    contactNumber: z.string().min(1).max(20),
    players: z.array(teamPlayerSchema).min(1).max(40),
    paymentScreenshotUrl: z.string().min(1),
    customResponses: z.record(z.string()).optional(),
  }),
  outputSchema: z.object({ success: z.boolean(), entryPassId: z.string() }),
  execute: async ({ input }) => {
    const phone = input.contactNumber.replace(/[\s\-().]/g, '');
    if (!PHONE.test(phone)) throw new ZiteError({ code: 'BAD_REQUEST', message: 'Please enter a valid Indian mobile number.' });
    if (!input.teamName.trim() || !input.captainName.trim()) {
      throw new ZiteError({ code: 'BAD_REQUEST', message: 'Team name and captain name are required.' });
    }

    const tournament = await zite.tournaments.findOne({ id: input.tournamentId });
    if (!tournament) throw new ZiteError({ code: 'NOT_FOUND', message: 'Tournament not found.' });
    if (tournament.status !== 'Registration Open') throw new ZiteError({ code: 'BAD_REQUEST', message: 'Registration is not open for this tournament.' });

    const { records: dup } = await zite.tournamentParticipants.findAll({
      filters: { tournament: input.tournamentId, phone, status: { not: 'Rejected' } },
      limit: 1,
      fields: ['id'],
    });
    if (dup.length) throw new ZiteError({ code: 'CONFLICT', message: 'A team with this contact number is already registered.' });

    await checkCapacity(tournament, 'Team');

    const entryPassId = newEntryPassId();
    await zite.tournamentParticipants.create({
      record: {
        memberName: input.captainName.trim(),
        memberEmail: '',
        phone,
        tournament: input.tournamentId,
        status: 'Pending',
        entryPassId,
        registrationType: 'Team',
        teamName: input.teamName.trim(),
        teamPlayers: JSON.stringify(input.players),
        isGuest: true,
        paymentScreenshot: [{ url: input.paymentScreenshotUrl }],
        customResponses: JSON.stringify(input.customResponses ?? {}),
        ...(input.customResponses?.captainNomination ? { captainNomination: input.customResponses.captainNomination as any } : {}),
      },
    });
    return { success: true, entryPassId };
  },
});
