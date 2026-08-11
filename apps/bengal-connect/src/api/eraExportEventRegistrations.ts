import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({ eventId: z.string() }),
  outputSchema: z.object({ csvData: z.string(), eventTitle: z.string() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    const isAdmin = context.user.role === 'Admin' || context.user.role === 'Super Admin';
    const member = await zite.members.findOne({ filters: { email: context.user.email } });
    const roles = (member?.customRole ?? '').split(',').map(s => s.trim().toLowerCase());
    const isERA = roles.some(r => r.includes('era') || r.includes('event'));
    if (!isAdmin && !isERA) throw new ZiteError({ code: 'FORBIDDEN', message: 'Access denied.' });

    const event = await zite.events.findOne({ id: input.eventId });
    if (!event) throw new ZiteError({ code: 'NOT_FOUND', message: 'Event not found.' });

    const { records } = await zite.eventRegistrations.findAll({
      filters: { event: input.eventId, status: 'Approved' },
      limit: 2000,
    });

    const esc = (v: string) => {
      if (v.includes(',') || v.includes('"') || v.includes('\n')) return `"${v.replace(/"/g, '""')}"`;
      return v;
    };

    const header = 'Name,Email,Phone,Food Preference,Number Of People,Entry Pass ID,Payment Screenshot URL';
    const rows = records.map(r => [
      esc(r.fullName ?? ''), esc(r.email ?? ''), esc(r.phone ?? ''),
      esc((r as any).foodPreference ?? ''), String((r as any).numberOfPeople ?? 1),
      esc((r as any).entryPassId ?? ''), esc((r as any).paymentScreenshot?.[0]?.url ?? ''),
    ].join(','));

    return { csvData: [header, ...rows].join('\n'), eventTitle: event.eventTitle ?? 'event' };
  },
});
