import { z } from 'zod';
import { createEndpoint, Members } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Called after email verification — auto-approves the member record matching the authenticated user email',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    approved: z.boolean(),
    alreadyApproved: z.boolean(),
    message: z.string(),
  }),
  execute: async ({ context }) => {
    const { email } = context.user;

    const member = await Members.findOne({ filters: { email } });

    if (!member) {
      // Auto-create and approve if no record exists (edge case)
      return { approved: false, alreadyApproved: false, message: 'No registration found for this email.' };
    }

    if (member.status === 'Approved') {
      return { approved: true, alreadyApproved: true, message: 'Your membership is already approved!' };
    }

    if (member.status === 'Rejected') {
      return { approved: false, alreadyApproved: false, message: 'Your membership application was rejected. Please contact admin.' };
    }

    if (member.status === 'Verifying') {
      // Email verified — auto-approve the member
      await Members.update({
        id: member.id,
        record: { status: 'Approved' },
      });
      return { approved: true, alreadyApproved: false, message: 'Email verified! Your membership is now approved.' };
    }

    // "Pending" or other statuses — was submitted another way, awaiting admin
    return { approved: false, alreadyApproved: false, message: 'Your registration is pending admin review.' };
  },
});
