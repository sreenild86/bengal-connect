import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  description: 'Get published events (public and members-only). Also returns Upcoming events if the logged-in member has a matching role. Sold-out events show as "Sold Out" unless the viewer is an eligible role member who has not registered yet.',
  inputSchema: z.object({
    userEmail: z.string().optional(),
  }),
  outputSchema: z.object({
    events: z.array(z.object({
      id: z.string(),
      eventTitle: z.string().optional(),
      description: z.string().optional(),
      location: z.string().optional(),
      eventDate: z.string().optional(),
      status: z.string().optional(),
      displayStatus: z.string().optional(),
      coverImageUrl: z.string().optional(),
      maxAttendees: z.number().optional(),
      createdAt: z.string().optional(),
      registrationFormId: z.string().optional(),
      visibility: z.string().optional(),
      allowedRoles: z.string().optional(),
      soldOut: z.boolean().optional(),
      eventMode: z.string().optional(),
    })),
  }),
  execute: async ({ input }) => {
    // Always get Published events
    const { records: published } = await zite.events.findAll({ filters: { status: 'Published' } });

    // Also get Upcoming events and filter by member role
    let upcomingVisible: typeof published = [];
    let member: Awaited<ReturnType<typeof zite.members.findOne>> | undefined;
    let memberRoles: string[] = [];

    if (input.userEmail) {
      member = await zite.members.findOne({ filters: { email: input.userEmail, status: 'Approved' } });
      if (member) {
        memberRoles = (member.customRole ?? '').split(',').map(s => s.trim()).filter(Boolean);
        const { records: upcoming } = await zite.events.findAll({ filters: { status: 'Upcoming' } });
        upcomingVisible = upcoming.filter(e => {
          const allowed = ((e as any).allowedRoles ?? '').split(',').map((s: string) => s.trim()).filter(Boolean);
          if (allowed.length === 0) return false;
          return memberRoles.some(r => allowed.includes(r));
        });
      }
    }

    const allEvents = [...published, ...upcomingVisible];

    // For sold-out logic, check user's registrations
    let userRegEventIds = new Set<string>();
    if (input.userEmail) {
      const { records: userRegs } = await zite.eventRegistrations.findAll({
        filters: { email: input.userEmail, status: { not: 'Rejected' } },
        limit: 500,
        fields: ['event'],
      });
      for (const r of userRegs) {
        const eid = Array.isArray(r.event) ? r.event[0] : (r.event ?? '');
        if (eid) userRegEventIds.add(eid);
      }
    }

    return {
      events: allEvents.map(e => {
        const isSoldOut = !!(e as any).soldOut;
        let displayStatus = e.status ?? 'Published';

        if (isSoldOut) {
          // Check if user is an eligible role member who hasn't registered
          const allowedRoles = ((e as any).allowedRoles ?? '').split(',').map((s: string) => s.trim()).filter(Boolean);
          const hasEligibleRole = allowedRoles.length > 0 && memberRoles.some(r => allowedRoles.includes(r));
          const hasRegistered = userRegEventIds.has(e.id);

          if (hasEligibleRole && !hasRegistered) {
            // Eligible member who hasn't registered yet → show as Upcoming
            displayStatus = 'Upcoming';
          } else {
            // Everyone else sees Sold Out
            displayStatus = 'Sold Out';
          }
        }

        return {
          id: e.id,
          eventTitle: e.eventTitle,
          description: e.description,
          location: e.location,
          eventDate: e.eventDate,
          status: e.status,
          displayStatus,
          coverImageUrl: e.coverImageUrl,
          maxAttendees: e.maxAttendees,
          createdAt: e.createdAt,
          registrationFormId: e.registrationFormId,
          visibility: (e as any).visibility ?? 'Public',
          allowedRoles: (e as any).allowedRoles ?? '',
          soldOut: isSoldOut,
          eventMode: (e as any).eventMode ?? 'Offline',
        };
      }),
    };
  },
});
