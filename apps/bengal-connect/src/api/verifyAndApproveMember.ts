import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  description: 'Called after email verification — validates required fields then approves the member.',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    approved: z.boolean(),
    alreadyApproved: z.boolean(),
    message: z.string(),
    needsRegistration: z.boolean().optional(),
    missingField: z.string().optional(),
  }),
  execute: async ({ context }) => {
    await enrichCurrentUser(context);
    const { email, firstName, lastName } = context.user;

    const syncUserRole = async (memberName?: string) => {
      const nameParts = (memberName ?? `${firstName ?? ''} ${lastName ?? ''}`).trim().split(/\s+/);
      const fName = firstName || nameParts[0] || '';
      const lName = lastName || (nameParts.slice(1).join(' ') || undefined);
      await zite.users.bulkCreate({
        records: [{ email, firstName: fName, lastName: lName, role: 'Member' }],
        matchOn: ['email'],
      });
    };

    const member = await zite.members.findOne({ filters: { email } });

    if (!member || member.status === 'Pending') {
      return {
        approved: false,
        alreadyApproved: false,
        needsRegistration: true,
        message: 'No completed registration found. Please fill in the registration form first.',
      };
    }

    if (member.status === 'Approved') {
      await syncUserRole(member.fullName);
      return { approved: true, alreadyApproved: true, message: 'Your membership is already active!' };
    }

    if (member.status === 'Rejected') {
      return { approved: false, alreadyApproved: false, message: 'Your membership application was rejected. Please contact admin.' };
    }

    if (member.status === 'Verifying') {
      // Only check the two truly mandatory fields that every member must have
      if (!member.phone?.trim()) {
        return {
          approved: false,
          alreadyApproved: false,
          needsRegistration: true,
          missingField: 'Phone Number',
          message: '"Phone Number" is required. Please go back and complete your registration.',
        };
      }
      if (!member.hometown?.trim()) {
        return {
          approved: false,
          alreadyApproved: false,
          needsRegistration: true,
          missingField: 'Hometown',
          message: '"Hometown (in Bengal)" is required. Please go back and complete your registration.',
        };
      }

      // All required fields present — approve
      await Promise.all([
        zite.members.update({ id: member.id, record: { status: 'Approved' } }),
        syncUserRole(member.fullName),
      ]);
      return { approved: true, alreadyApproved: false, message: 'Email verified! Your membership is now approved.' };
    }

    return { approved: false, alreadyApproved: false, message: 'Your registration is pending admin review.' };
  },
});
