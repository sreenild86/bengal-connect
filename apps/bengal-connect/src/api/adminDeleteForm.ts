import { z } from 'zod';
import { createEndpoint, Forms, FormFields, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Delete a form and all its fields',
  authenticated: true,
  inputSchema: z.object({ id: z.string() }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    const form = await Forms.findOne({ id: input.id });
    if (form?.formType === 'Member Registration') throw new Error('Cannot delete the Member Registration form');
    // Delete all fields belonging to this form
    const fields = await FormFields.findAll({ filters: { formId: input.id }, limit: 500 });
    for (const f of fields.records) {
      await FormFields.delete({ id: f.id });
    }
    await Forms.delete({ id: input.id });
    return { success: true };
  },
});
