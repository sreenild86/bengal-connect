import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  description: 'Delete a form and all its fields',
  authenticated: true,
  inputSchema: z.object({ id: z.string() }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    const form = await zite.forms.findOne({ id: input.id });
    if (form?.formType === 'Member Registration') throw new Error('Cannot delete the Member Registration form');
    // Delete all fields belonging to this form
    const fields = await zite.formFields.findAll({ filters: { formId: input.id }, limit: 500 });
    for (const f of fields.records) {
      await zite.formFields.delete({ id: f.id });
    }
    await zite.forms.delete({ id: input.id });
    return { success: true };
  },
});
