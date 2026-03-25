import { z } from 'zod';
import { createEndpoint, Members, Users } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Called after email verification — auto-approves the member record matching the authenticated user email, and assigns the Member role in the Users table.',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    approved: z.boolean(),
    alreadyApproved: z.boolean(),
    message: z.string(),
  }),
  execute: async ({ context }) => {
    const { email, firstName, lastName } = context.user;

    // Helper: sync Users table with Member role
    const syncUserRole = async (memberName?: string) => {
      const nameParts = (memberName ?? `${firstName ?? ''} ${lastName ?? ''}`).trim().split(/\s+/);
      const fName = firstName ?? nameParts[0] ?? '';
      const lName = lastName ?? (nameParts.slice(1).join(' ') || undefined);
      await Users.bulkCreate({
        records: [{ email, firstName: fName, lastName: lName, role: 'Member' }],
        matchOn: ['email'],
      });
    };

    const member = await Members.findOne({ filters: { email } });

    if (!member) {
      // No member registration found — still ensure the Users record has Member role
      // and create a basic Members record so both tables are in sync
      await Promise.all([
        syncUserRole(),
        Members.bulkCreate({
          records: [{ fullName: `${firstName ?? ''} ${lastName ?? ''}`.trim() || email, email, status: 'Approved', registeredAt: new Date().toISOString() }],
          matchOn: ['email'],
        }),
      ]);
      return { approved: true, alreadyApproved: false, message: 'Welcome! Your account is now set up as a member.' };
    }

    if (member.status === 'Approved') {
      // Already approved — still ensure Users table is in sync
      await syncUserRole(member.fullName);
      return { approved: true, alreadyApproved: true, message: 'Your membership is already approved!' };
    }

    if (member.status === 'Rejected') {
      return { approved: false, alreadyApproved: false, message: 'Your membership application was rejected. Please contact admin.' };
    }

    if (member.status === 'Verifying') {
      // Email verified — approve the member and sync Users table
      await Promise.all([
        Members.update({ id: member.id, record: { status: 'Approved' } }),
        syncUserRole(member.fullName),
      ]);
      return { approved: true, alreadyApproved: false, message: 'Email verified! Your membership is now approved.' };
    }

    // "Pending" or other statuses — awaiting admin review
    return { approved: false, alreadyApproved: false, message: 'Your registration is pending admin review.' };
  },
});
