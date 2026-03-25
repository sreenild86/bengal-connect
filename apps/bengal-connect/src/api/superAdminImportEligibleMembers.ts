import { z } from 'zod';
import { createEndpoint, CouponEligibleMembers, TournamentParticipants, EventRegistrations, Members, Events, Tournaments, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  description: 'Import members from tournament participants, event registrations, or approved members into the coupon eligible list',
  inputSchema: z.object({
    source: z.enum(['tournament', 'event', 'members']),
    sourceId: z.string().optional(), // tournament or event ID
    category: z.enum(['Player', 'Event Performer', 'Normal Member']),
  }),
  outputSchema: z.object({ imported: z.number(), skipped: z.number(), message: z.string() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Super Admin only' });
    }

    let people: { name: string; email: string; phone: string }[] = [];
    let sourceName = '';
    let eventOrTournamentName = '';

    if (input.source === 'tournament') {
      if (!input.sourceId) throw new ZiteError({ code: 'BAD_REQUEST', message: 'Tournament ID required' });
      const tournament = await Tournaments.findOne({ id: input.sourceId });
      eventOrTournamentName = tournament?.tournamentName ?? '';
      sourceName = `Tournament: ${eventOrTournamentName}`;
      const { records } = await TournamentParticipants.findAll({
        filters: { tournament: input.sourceId, status: 'Approved' },
        limit: 500,
        fields: ['memberName', 'memberEmail', 'phone'],
      });
      people = records.map(r => ({
        name: r.memberName ?? '',
        email: r.memberEmail ?? '',
        phone: r.phone ?? '',
      }));
    } else if (input.source === 'event') {
      if (!input.sourceId) throw new ZiteError({ code: 'BAD_REQUEST', message: 'Event ID required' });
      const event = await Events.findOne({ id: input.sourceId });
      eventOrTournamentName = event?.eventTitle ?? '';
      sourceName = `Event: ${eventOrTournamentName}`;
      const { records } = await EventRegistrations.findAll({
        filters: { event: input.sourceId, status: { in: ['Confirmed', 'Approved', 'Checked In'] } },
        limit: 500,
        fields: ['fullName', 'email', 'phone'],
      });
      people = records.map(r => ({
        name: r.fullName ?? '',
        email: r.email ?? '',
        phone: r.phone ?? '',
      }));
    } else {
      sourceName = 'Approved Members';
      eventOrTournamentName = '';
      const { records } = await Members.findAll({
        filters: { status: 'Approved' },
        limit: 500,
        fields: ['fullName', 'email', 'phone'],
      });
      people = records.map(r => ({
        name: r.fullName ?? '',
        email: r.email ?? '',
        phone: r.phone ?? '',
      }));
    }

    if (people.length === 0) {
      return { imported: 0, skipped: 0, message: 'No members found to import.' };
    }

    // Get existing emails to skip duplicates
    const { records: existing } = await CouponEligibleMembers.findAll({ limit: 2000, fields: ['email'] });
    const existingEmails = new Set(existing.map(e => (e.email ?? '').toLowerCase()).filter(Boolean));

    const newPeople = people.filter(p => {
      if (!p.email) return true; // no email = always add
      return !existingEmails.has(p.email.toLowerCase());
    });

    let imported = 0;
    // Bulk create in chunks of 100
    for (let i = 0; i < newPeople.length; i += 100) {
      const chunk = newPeople.slice(i, i + 100);
      const result = await CouponEligibleMembers.bulkCreate({
        records: chunk.map(p => ({
          name: p.name,
          email: p.email,
          phone: p.phone,
          category: input.category,
          source: sourceName,
          eventOrTournament: eventOrTournamentName,
        })),
      });
      imported += result.records.length;
    }

    const skipped = people.length - imported;
    return {
      imported,
      skipped,
      message: `Imported ${imported} member(s) from ${sourceName}. ${skipped > 0 ? `${skipped} duplicate(s) skipped.` : ''}`,
    };
  },
});
