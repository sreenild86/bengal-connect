import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  description: 'Get all volunteer updates, with optional category filter',
  authenticated: true,
  inputSchema: z.object({
    category: z.enum(['event', 'tournament', 'general', 'all']).optional(),
  }),
  outputSchema: z.object({
    updates: z.array(z.object({
      id: z.string(),
      title: z.string(),
      content: z.string(),
      category: z.string(),
      relatedName: z.string().optional(),
      postedByName: z.string(),
      postedByEmail: z.string(),
      priority: z.string(),
      createdAt: z.string().optional(),
      updatedAt: z.string().optional(),
      isOwn: z.boolean(),
    })),
    events: z.array(z.object({ id: z.string(), name: z.string() })),
    tournaments: z.array(z.object({ id: z.string(), name: z.string() })),
    volunteerName: z.string(),
  }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    const isAdminRole = context.user.role === 'Admin' || context.user.role === 'Super Admin';
    let volunteerName = [context.user.firstName, context.user.lastName].filter(Boolean).join(' ') || context.user.email;

    if (!isAdminRole) {
      const member = await zite.members.findOne({ filters: { email: context.user.email } });
      const customRoles = (member?.customRole ?? '').split(',').map(s => s.trim().toLowerCase());
      if (!customRoles.includes('volunteer')) {
        throw new ZiteError({ code: 'FORBIDDEN', message: 'Only Volunteers, Admins, or Super Admins can access this page' });
      }
      volunteerName = member?.fullName ?? volunteerName;
    }

    const filters: Record<string, unknown> = {};
    if (input.category && input.category !== 'all') {
      const catMap: Record<string, string> = { event: 'Event', tournament: 'Tournament', general: 'General' };
      filters.category = catMap[input.category];
    }

    const [{ records }, { records: eventRecords }, { records: tournamentRecords }] = await Promise.all([
      zite.volunteerUpdates.findAll({ filters, limit: 200 }),
      zite.events.findAll({ limit: 200, fields: ['id', 'eventTitle'] }),
      zite.tournaments.findAll({ limit: 200, fields: ['id', 'tournamentName'] }),
    ]);

    const updates = records
      .sort((a, b) => new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime())
      .map(u => ({
        id: u.id,
        title: u.title ?? '',
        content: u.content ?? '',
        category: u.category ?? 'General',
        relatedName: u.relatedEventOrTournament ?? undefined,
        postedByName: u.postedByName ?? 'Unknown',
        postedByEmail: u.postedByEmail ?? '',
        priority: u.priority ?? 'Normal',
        createdAt: u.createdAt ?? undefined,
        updatedAt: u.updatedAt ?? undefined,
        isOwn: u.postedByEmail === context.user.email,
      }));

    return {
      updates,
      events: eventRecords.map(e => ({ id: e.id, name: e.eventTitle ?? 'Unnamed Event' })),
      tournaments: tournamentRecords.map(t => ({ id: t.id, name: t.tournamentName ?? 'Unnamed Tournament' })),
      volunteerName,
    };
  },
});
