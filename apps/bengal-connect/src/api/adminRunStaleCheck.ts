import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

const REMINDER_DAYS = 30;            // days in Verifying before reminder
const DELETE_AFTER_REMINDER_DAYS = 2; // days after reminder before deletion

export default createEndpoint({
  description: 'Admin: process stale Verifying registrations — mark reminder at 30 days, delete at 32 days',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    remindersMarked:  z.number(),
    reminderMembers:  z.array(z.object({ name: z.string(), email: z.string(), daysSince: z.number() })),
    membersDeleted:   z.number(),
    deletedMembers:   z.array(z.object({ name: z.string(), email: z.string() })),
    usersDeleted:     z.number(),
  }),
  execute: async ({ context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });

    const now = new Date();
    const reminderCutoff = new Date(now.getTime() - REMINDER_DAYS * 24 * 60 * 60 * 1000);
    const deleteCutoff   = new Date(now.getTime() - DELETE_AFTER_REMINDER_DAYS * 24 * 60 * 60 * 1000);

    // Fetch all members currently stuck in Verifying
    const { records } = await zite.members.findAll({ filters: { status: 'Verifying' }, limit: 500 });

    const reminderMembers: { name: string; email: string; daysSince: number }[] = [];
    const deletedMembers:  { name: string; email: string }[] = [];
    let usersDeleted = 0;

    // ── Phase 1: Delete — reminder was sent 2+ days ago, still Verifying ──────
    for (const member of records) {
      if (!member.reminderSentAt) continue;
      const reminderDate = new Date(member.reminderSentAt);
      if (reminderDate >= deleteCutoff) continue; // reminder sent < 2 days ago, not yet

      await zite.members.delete({ id: member.id });
      deletedMembers.push({ name: member.fullName ?? 'Unknown', email: member.email ?? '' });

      // Also delete the linked auth user so they can re-register cleanly
      if (member.email) {
        const user = await zite.users.findOne({ filters: { email: member.email } });
        if (user) {
          await zite.users.delete({ id: user.id });
          usersDeleted++;
        }
      }
    }

    const deletedEmails = new Set(deletedMembers.map(d => d.email));

    // ── Phase 2: Remind — stuck > 30 days, no reminder sent yet ───────────────
    for (const member of records) {
      if (member.reminderSentAt) continue;                        // already reminded
      if (deletedEmails.has(member.email ?? '')) continue;        // just deleted
      if (!member.registeredAt) continue;

      const registeredAt = new Date(member.registeredAt);
      if (registeredAt >= reminderCutoff) continue;               // < 30 days, too soon

      const daysSince = Math.floor((now.getTime() - registeredAt.getTime()) / (1000 * 60 * 60 * 24));

      // Mark reminder timestamp so deletion check triggers in 2 days
      await zite.members.update({ id: member.id, record: { reminderSentAt: now.toISOString() } });

      reminderMembers.push({ name: member.fullName ?? 'Unknown', email: member.email ?? '', daysSince });

      // ── To send an actual email, connect an Email integration and uncomment: ──
      // await Email.send({
      //   to: member.email!,
      //   fromName: 'Bongo Buddies Bengaluru',
      //   subject: 'Complete your BBB registration — action needed!',
      //   html: `
      //     <h2>Hi ${member.fullName ?? 'there'},</h2>
      //     <p>Your registration with <strong>Bongo Buddies in Bengaluru</strong> has been
      //     pending for ${daysSince} days. Please sign up / log in at
      //     <a href="${process.env.ZITE_APP_URL}/register">${process.env.ZITE_APP_URL}/register</a>
      //     using the <strong>same email address</strong> to complete the email verification.</p>
      //     <p><strong>⚠️ If not completed within 2 days, your registration will be removed.</strong></p>
      //     <p>See you soon 🎉<br/>— BBB Admin</p>
      //   `,
      // });
    }

    return {
      remindersMarked: reminderMembers.length,
      reminderMembers,
      membersDeleted:  deletedMembers.length,
      deletedMembers,
      usersDeleted,
    };
  },
});
