import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { checkCapacity, newEntryPassId, teamPlayerSchema } from '../lib/tournamentReg';

const PHONE = /^(\+91|0)?[6-9][0-9]{9}$/;

export default createEndpoint({
  description: 'Registers a non-member (individual or team) for a tournament that is open to the public',
  inputSchema: z.object({
    tournamentId: z.string(),
    registrationType: z.enum(['Individual', 'Team']).optional(),
    teamName: z.string().max(100).optional(),
    captainName: z.string().min(1).max(100),
    contactNumber: z.string().min(1).max(20),
    players: z.array(teamPlayerSchema).max(40).optional(),
    playingPosition: z.string().max(60).optional(),
    level: z.string().max(30).optional(),
    paymentScreenshotUrl: z.string().min(1),
    customResponses: z.record(z.string()).optional(),
  }),
  outputSchema: z.object({ success: z.boolean(), entryPassId: z.string() }),
  execute: async ({ input }) => {
    const type = input.registrationType ?? 'Team';
    const phone = input.contactNumber.replace(/[\s\-().]/g, '');
    if (!PHONE.test(phone)) throw new ZiteError({ code: 'BAD_REQUEST', message: 'Please enter a valid Indian mobile number.' });
    if (!input.captainName.trim()) throw new ZiteError({ code: 'BAD_REQUEST', message: 'Name is required.' });
    if (type === 'Team' && (!input.teamName?.trim() || !input.players?.length)) {
      throw new ZiteError({ code: 'BAD_REQUEST', message: 'Team name and at least one player are required.' });
    }

    const tournament = await zite.tournaments.findOne({ id: input.tournamentId });
    if (!tournament) throw new ZiteError({ code: 'NOT_FOUND', message: 'Tournament not found.' });
    if (tournament.status !== 'Registration Open') throw new ZiteError({ code: 'BAD_REQUEST', message: 'Registration is not open for this tournament.' });
    if (!tournament.openToPublic) throw new ZiteError({ code: 'FORBIDDEN', message: 'This tournament is open to approved BBB members only.' });
    if (type === 'Team' && !(tournament.teamFee ?? 0) && !(tournament.publicTeamFee ?? 0)) {
      throw new ZiteError({ code: 'BAD_REQUEST', message: 'Team entries are not available for this tournament.' });
    }

    const { records: dup } = await zite.tournamentParticipants.findAll({
      filters: { tournament: input.tournamentId, phone, status: { not: 'Rejected' } },
      limit: 1,
      fields: ['id'],
    });
    if (dup.length) throw new ZiteError({ code: 'CONFLICT', message: 'Someone with this contact number is already registered.' });

    await checkCapacity(tournament, type);

    const entryPassId = newEntryPassId();
    await zite.tournamentParticipants.create({
      record: {
        memberName: input.captainName.trim(),
        memberEmail: '',
        phone,
        tournament: input.tournamentId,
        status: 'Pending',
        entryPassId,
        registrationType: type,
        ...(type === 'Team'
          ? { teamName: input.teamName!.trim(), teamPlayers: JSON.stringify(input.players) }
          : { playingPosition: input.playingPosition ?? '', level: input.level ?? '' }),
        isGuest: true,
        paymentScreenshot: [{ url: input.paymentScreenshotUrl }],
        customResponses: JSON.stringify(input.customResponses ?? {}),
        ...(input.customResponses?.captainNomination ? { captainNomination: input.customResponses.captainNomination as any } : {}),
      } as any,
    });
    return { success: true, entryPassId };
  },
});
