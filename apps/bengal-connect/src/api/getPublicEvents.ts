import { z } from 'zod';
import { createEndpoint, Events, Members } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Get published events (public and members-only). Also returns Upcoming events if the logged-in member has a matching role.',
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
      coverImageUrl: z.string().optional(),
      maxAttendees: z.number().optional(),
      createdAt: z.string().optional(),
      registrationFormId: z.string().optional(),
      visibility: z.string().optional(),
      allowedRoles: z.string().optional(),
    })),
  }),
  execute: async ({ input }) => {
    // Always get Published events
    const { records: published } = await Events.findAll({ filters: { status: 'Published' } });

    // Also get Upcoming events and filter by member role
    let upcomingVisible: typeof published = [];
    if (input.userEmail) {
      const member = await Members.findOne({ filters: { email: input.userEmail, status: 'Approved' } });
      if (member) {
        const memberRoles = (member.customRole ?? '').split(',').map(s => s.trim()).filter(Boolean);
        const { records: upcoming } = await Events.findAll({ filters: { status: 'Upcoming' } });
        upcomingVisible = upcoming.filter(e => {
          const allowed = ((e as any).allowedRoles ?? '').split(',').map((s: string) => s.trim()).filter(Boolean);
          if (allowed.length === 0) return false; // No roles specified = hidden
          return memberRoles.some(r => allowed.includes(r));
        });
      }
    }

    const allEvents = [...published, ...upcomingVisible];

    return {
      events: allEvents.map(e => ({
        id: e.id,
        eventTitle: e.eventTitle,
        description: e.description,
        location: e.location,
        eventDate: e.eventDate,
        status: e.status,
        coverImageUrl: e.coverImageUrl,
        maxAttendees: e.maxAttendees,
        createdAt: e.createdAt,
        registrationFormId: e.registrationFormId,
        visibility: (e as any).visibility ?? 'Public',
        allowedRoles: (e as any).allowedRoles ?? '',
      })),
    };
  },
});
