import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  description: "Admin changes a member's gender (keeps the registration answer in sync)",
  authenticated: true,
  inputSchema: z.object({
    memberId: z.string(),
    gender: z.enum(['Male', 'Female', 'Non-binary / Third gender', 'Prefer not to say']),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    const m = await zite.members.findOne({ id: input.memberId });
    if (!m) throw new ZiteError({ code: 'NOT_FOUND', message: 'Member not found' });
    let custom: Record<string, string> = {};
    try { custom = m.customResponses ? JSON.parse(m.customResponses) : {}; } catch { /* ignore */ }
    custom['gender'] = input.gender;
    // Admin-set gender is final — the member can no longer change it themselves
    custom['genderChangeUsed'] = 'true';
    await zite.members.update({ id: m.id, record: { gender: input.gender, customResponses: JSON.stringify(custom) } });
    return { success: true };
  },
});
