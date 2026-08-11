import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { paginateAll } from '../lib/dbHelpers';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({
    query: z.string().min(2),
    limit: z.number().optional(),
  }),
  outputSchema: z.object({
    members: z.array(z.object({
      id: z.string(),
      fullName: z.string(),
      email: z.string(),
      phone: z.string().optional(),
      customRoles: z.array(z.string()),
    })),
  }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin')
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });

    const isSuperAdmin = context.user.role === 'Super Admin';
    let isTrusted = isSuperAdmin;
    if (!isTrusted) {
      const mem = await zite.members.findOne({ filters: { email: context.user.email }, fields: ['customRole'] });
      const roles = (mem?.customRole ?? '').split(',').map(r => r.trim().toLowerCase());
      isTrusted = roles.includes('pda');
    }

    const q = input.query.trim().toLowerCase();
    const limit = input.limit ?? 20;

    // Use DB-level `contains` on fullName and email to narrow results
    const [byName, byEmail] = await Promise.all([
      zite.members.findAll({
        filters: { status: 'Approved', fullName: { contains: q } },
        limit: 200,
        fields: ['fullName', 'email', 'phone', 'customRole'],
      }),
      zite.members.findAll({
        filters: { status: 'Approved', email: { contains: q } },
        limit: 200,
        fields: ['fullName', 'email', 'phone', 'customRole'],
      }),
    ]);

    // Deduplicate
    const seen = new Set<string>();
    const allRecords: typeof byName.records = [];
    for (const r of [...byName.records, ...byEmail.records]) {
      if (!seen.has(r.id)) {
        seen.add(r.id);
        allRecords.push(r);
      }
    }

    // Also check phone digits match (already in the narrowed set)
    const digits = q.replace(/\D/g, '');
    let matched = allRecords;
    if (digits.length > 0 && matched.length < limit) {
      // If we don't have enough matches yet, also search by phone
      const byPhone = await zite.members.findAll({
        filters: { status: 'Approved', phone: { contains: digits } },
        limit: 100,
        fields: ['fullName', 'email', 'phone', 'customRole'],
      });
      for (const r of byPhone.records) {
        if (!seen.has(r.id)) {
          seen.add(r.id);
          matched.push(r);
        }
      }
    }

    const result = matched.slice(0, limit);

    const maskEmailFn = (e: string) => isTrusted ? e : (e ? e.replace(/(.{2}).*(@.*)/, '$1•••$2') : '');
    const maskPhoneFn = (p: string) => isTrusted ? p : (p ? p.replace(/.(?=.{4})/g, '•') : '');

    return {
      members: result.map(m => ({
        id: m.id,
        fullName: m.fullName ?? '—',
        email: maskEmailFn(m.email ?? ''),
        phone: m.phone ? maskPhoneFn(m.phone) : undefined,
        customRoles: m.customRole ? m.customRole.split(',').map(s => s.trim()).filter(Boolean) : [],
      })),
    };
  },
});
