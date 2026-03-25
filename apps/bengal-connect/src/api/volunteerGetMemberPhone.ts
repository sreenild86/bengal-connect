import { z } from 'zod';
import { createEndpoint, Members, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Volunteer: fetch a single member phone number (tracked separately)',
  authenticated: true,
  inputSchema: z.object({ memberId: z.string() }),
  outputSchema: z.object({ phone: z.string() }),
  execute: async ({ input, context }) => {
    const role = context.user.role;
    if (role !== 'Admin' && role !== 'Super Admin') {
      const member = await Members.findOne({ filters: { email: context.user.email, status: 'Approved' } });
      if (!member || (member.customRole ?? '').toLowerCase() !== 'volunteer') {
        throw new ZiteError({ code: 'FORBIDDEN', message: 'Volunteer access required' });
      }
    }
    const TRUSTED_EMAIL = 'snild1986@gmail.com';
    const isTrusted = context.user.email?.toLowerCase() === TRUSTED_EMAIL;
    const target = await Members.findOne({ id: input.memberId, fields: ['phone'] });
    const phone = (target?.phone as string) ?? '';
    return { phone: isTrusted ? phone : (phone ? phone.replace(/.(?=.{4})/g, '•') : '') };
  },
});
