import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({
    entryPassId: z.string().min(1),
    eventId: z.string().optional(),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    registration: z.object({
      id: z.string(),
      fullName: z.string(),
      email: z.string(),
      phone: z.string(),
      eventTitle: z.string(),
      foodPreference: z.string(),
      numberOfPeople: z.number(),
      entryPassId: z.string(),
      companionNames: z.string(),
      previousStatus: z.string(),
      alreadyCheckedIn: z.boolean(),
    }),
  }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    // Verify ERA / admin access
    const isAdmin = context.user.role === 'Admin' || context.user.role === 'Super Admin';
    const member = await zite.members.findOne({ filters: { email: context.user.email } });
    const roles = (member?.customRole ?? '').split(',').map(s => s.trim().toLowerCase());
    const isERA = roles.some(r => r.includes('era') || r.includes('event'));
    if (!isAdmin && !isERA) throw new ZiteError({ code: 'FORBIDDEN', message: 'Access denied.' });

    // Find registration by entry pass ID
    const { records } = await zite.eventRegistrations.findAll({
      filters: { entryPassId: input.entryPassId },
      limit: 10,
    });

    // If eventId filter provided, narrow down
    let reg = records[0];
    if (input.eventId && records.length > 1) {
      reg = records.find(r => {
        const eid = Array.isArray(r.event) ? r.event[0] : r.event;
        return eid === input.eventId;
      }) ?? records[0];
    }

    if (!reg) throw new ZiteError({ code: 'NOT_FOUND', message: 'No registration found with this Entry Pass ID.' });

    const previousStatus = reg.status ?? 'Unknown';
    const alreadyCheckedIn = previousStatus === 'Checked In';

    if (previousStatus !== 'Approved' && previousStatus !== 'Checked In') {
      throw new ZiteError({
        code: 'BAD_REQUEST',
        message: `Cannot check in — registration status is "${previousStatus}". Only approved registrations can be checked in.`,
      });
    }

    // Get event title
    const eventId = Array.isArray(reg.event) ? reg.event[0] : reg.event;
    let eventTitle = '';
    if (eventId) {
      const evt = await zite.events.findOne({ id: eventId });
      eventTitle = evt?.eventTitle ?? '';
    }

    // Update status to Checked In (if not already)
    if (!alreadyCheckedIn) {
      await zite.eventRegistrations.update({ id: reg.id, record: { status: 'Checked In' } });
    }

    return {
      success: true,
      registration: {
        id: reg.id,
        fullName: reg.fullName ?? '',
        email: reg.email ?? '',
        phone: reg.phone ?? '',
        eventTitle,
        foodPreference: reg.foodPreference ?? '',
        numberOfPeople: reg.numberOfPeople ?? 1,
        entryPassId: reg.entryPassId ?? '',
        companionNames: (reg as any).companionNames ?? '',
        previousStatus,
        alreadyCheckedIn,
      },
    };
  },
});
