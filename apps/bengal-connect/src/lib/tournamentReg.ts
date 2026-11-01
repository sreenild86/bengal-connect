import { z } from 'zod';
import { zite } from 'zitejs/db';
import { ZiteError } from 'zitejs/backend';

export const teamPlayerSchema = z.object({
  name: z.string().min(1).max(100),
  phone: z.string().max(20),
  position: z.string().max(60),
  level: z.string().max(30),
});

export function newEntryPassId() {
  return `EP-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
}

type Tournament = NonNullable<Awaited<ReturnType<typeof zite.tournaments.findOne>>>;

/** Throws if the tournament has no free slot left for this registration type. */
export async function checkCapacity(t: Tournament, type: 'Individual' | 'Team') {
  const cap = type === 'Team' ? (t.maxTeams ?? 0) : (t.maxParticipants ?? 0);
  if (!cap || cap <= 0) return;
  const { records } = await zite.tournamentParticipants.findAll({
    filters: { tournament: t.id, status: { not: 'Rejected' } },
    limit: 2000,
    fields: ['registrationType'],
  });
  const used = records.filter(r => (r.registrationType === 'Team' ? 'Team' : 'Individual') === type).length;
  if (used >= cap) {
    throw new ZiteError({
      code: 'BAD_REQUEST',
      message: type === 'Team' ? 'All team slots are filled for this tournament.' : 'All individual slots are filled for this tournament.',
    });
  }
}
