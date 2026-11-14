import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  description: 'Lets an admin change one answer on a form submission (e.g. preferred team name)',
  authenticated: true,
  inputSchema: z.object({ id: z.string(), key: z.string(), value: z.string() }),
  outputSchema: z.object({ responses: z.string() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    const sub = await zite.formSubmissions.findOne({ id: input.id });
    if (!sub) throw new ZiteError({ code: 'NOT_FOUND', message: 'Submission not found' });
    let responses: Record<string, string> = {};
    try { responses = JSON.parse(sub.responses ?? '{}'); } catch {}
    responses[input.key] = input.value;
    const json = JSON.stringify(responses);
    await zite.formSubmissions.update({ id: input.id, record: { responses: json } });
    return { responses: json };
  },
});
