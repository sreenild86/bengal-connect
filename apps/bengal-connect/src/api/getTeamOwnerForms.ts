import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  authenticated: true,
  description: 'Lists Team Owner Registration forms so organisers can link one to a tournament',
  inputSchema: z.object({}),
  outputSchema: z.object({ forms: z.array(z.object({ id: z.string(), formName: z.string(), active: z.boolean() })) }),
  execute: async () => {
    const { records } = await zite.forms.findAll({
      filters: { formType: 'Team Owner Registration' },
      limit: 100,
      fields: ['formName', 'active'],
    });
    return { forms: records.map(f => ({ id: f.id, formName: f.formName ?? 'Untitled', active: !!f.active })) };
  },
});
