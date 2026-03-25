import { z } from 'zod';
import { createEndpoint, TournamentParticipants, TournamentTeams, ZiteError, AdminActivityLog } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({ id: z.string() }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Only admins can delete participants.' });
    }

    const participant = await TournamentParticipants.findOne({ id: input.id });
    if (!participant) throw new ZiteError({ code: 'NOT_FOUND', message: 'Participant not found.' });

    // Remove participant from their assigned team if applicable
    if (participant.assignedTeam) {
      const tournamentId = Array.isArray(participant.tournament) ? participant.tournament[0] : participant.tournament;
      if (tournamentId) {
        const { records: teams } = await TournamentTeams.findAll({
          filters: { tournament: tournamentId },
        });
        for (const team of teams) {
          if (team.teamName === participant.assignedTeam || team.id === participant.assignedTeam) {
            const currentPlayers = (team.playerNames ?? '').split(',').map((n: string) => n.trim()).filter(Boolean);
            const updatedPlayers = currentPlayers.filter((n: string) => n !== participant.memberName);
            const updates: Partial<typeof team> = { playerNames: updatedPlayers.join(', ') };
            if (team.captain === participant.memberName) {
              updates.captain = '';
            }
            await TournamentTeams.update({ id: team.id, record: updates });
            break;
          }
        }
      }
    }

    await TournamentParticipants.delete({ id: input.id });

    await AdminActivityLog.create({
      record: {
        action: 'Deleted Tournament Participant',
        details: `Removed ${participant.memberName ?? 'Unknown'} from tournament`,
        actorEmail: context.user.email,
        actorName: context.user.firstName ?? context.user.email,
        actorRole: context.user.role ?? '',
        targetType: 'Tournament Participant',
        targetName: participant.memberName ?? 'Unknown',
        performedAt: new Date().toISOString(),
      },
    });

    return { success: true };
  },
});
