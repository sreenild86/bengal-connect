import { z } from 'zod';
import { createEndpoint, NdaAgreements, Users, Members, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({
    targetEmails: z.array(z.string()),
  }),
  outputSchema: z.object({
    dispatched: z.number(),
    skipped: z.number(),
  }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Super Admin')
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Super Admin only' });

    const now = new Date().toISOString();
    let dispatched = 0;
    let skipped = 0;

    // Get existing NDAs to avoid duplicates — paginate through all
    const { paginateAll } = await import('../lib/dbHelpers');
    const existing = await paginateAll(({ offset, limit }) =>
      NdaAgreements.findAll({ limit, offset, fields: ['memberEmail', 'status'] })
    );
    const existingEmails = new Set(existing.map((e: any) => (e.memberEmail ?? '').toLowerCase()));

    // Get user details for each target
    const recordsToCreate: Array<{
      memberName: string;
      memberEmail: string;
      status: string;
      dispatchedAt: string;
      memberRole: string;
      memberId: string;
    }> = [];

    for (const email of input.targetEmails) {
      const lowerEmail = email.toLowerCase();
      if (existingEmails.has(lowerEmail)) {
        skipped++;
        continue;
      }

      // Look up user role
      const user = await Users.findOne({ filters: { email: lowerEmail } });
      if (!user) { skipped++; continue; }

      // Look up member name
      const member = await Members.findOne({ filters: { email: lowerEmail }, fields: ['fullName'] });

      recordsToCreate.push({
        memberName: member?.fullName ?? user.firstName ?? email,
        memberEmail: lowerEmail,
        status: 'Pending',
        dispatchedAt: now,
        memberRole: user.role ?? 'Member',
        memberId: user.id,
      });
    }

    if (recordsToCreate.length > 0) {
      await NdaAgreements.bulkCreate({ records: recordsToCreate });
      dispatched = recordsToCreate.length;
    }

    return { dispatched, skipped };
  },
});
