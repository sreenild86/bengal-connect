import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { enrichCurrentUser } from '../lib/currentUser';

export default createEndpoint({
  description: 'Lets admins delete a team owner registration',
  authenticated: true,
  inputSchema: z.object({ id: z.string() }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only.' });
    const { records: forms } = await zite.forms.findAll({ filters: { formType: 'Team Owner Registration' }, limit: 200, fields: ['formName'] });
    const sub = await zite.formSubmissions.findOne({ id: input.id });
    if (!sub || !forms.some(f => f.id === sub.formId)) throw new ZiteError({ code: 'NOT_FOUND', message: 'Owner registration not found' });
    await zite.formSubmissions.delete({ id: input.id });
    return { success: true };
  },
});
