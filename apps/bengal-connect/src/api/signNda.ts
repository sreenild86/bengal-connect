import { z } from 'zod';
import { createEndpoint, NdaAgreements, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({ agreementId: z.string() }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    const agreement = await NdaAgreements.findOne({ id: input.agreementId });
    if (!agreement)
      throw new ZiteError({ code: 'NOT_FOUND', message: 'Agreement not found' });

    // Verify the agreement belongs to the current user
    if (agreement.memberEmail?.toLowerCase() !== context.user.email.toLowerCase())
      throw new ZiteError({ code: 'FORBIDDEN', message: 'This agreement does not belong to you' });

    if (agreement.status !== 'Pending')
      throw new ZiteError({ code: 'BAD_REQUEST', message: 'Agreement is not in pending state' });

    await NdaAgreements.update({
      id: input.agreementId,
      record: { status: 'Signed', signedAt: new Date().toISOString() },
    });

    return { success: true };
  },
});
