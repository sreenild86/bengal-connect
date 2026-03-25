import { z } from 'zod';
import { createEndpoint, Users, Members, NdaAgreements, ZiteError } from 'zite-integrations-backend-sdk';
import { paginateAll } from '../lib/dbHelpers';

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    targets: z.array(z.object({
      email: z.string(),
      name: z.string(),
      role: z.string(),
      hasNda: z.boolean(),
      ndaStatus: z.string().optional(),
    })),
  }),
  execute: async ({ context }) => {
    if (context.user.role !== 'Super Admin')
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Super Admin only' });

    // Paginate through all users, members, and NDAs
    const [allMembers, ndasRecords, allUsers] = await Promise.all([
      paginateAll(({ offset, limit }) =>
        Members.findAll({ filters: { status: 'Approved' }, limit, offset, fields: ['email', 'fullName', 'customRole'] })
      ),
      paginateAll(({ offset, limit }) =>
        NdaAgreements.findAll({ limit, offset, fields: ['memberEmail', 'status'] })
      ),
      paginateAll(({ offset, limit }) =>
        Users.findAll({ limit, offset })
      ),
    ]);

    const ndaByEmail = new Map<string, string>();
    for (const nda of ndasRecords) {
      if (nda.memberEmail) ndaByEmail.set(nda.memberEmail.toLowerCase(), nda.status ?? 'Pending');
    }

    const memberByEmail = new Map<string, { fullName?: string; customRole?: string }>();
    for (const m of allMembers) {
      if (m.email) memberByEmail.set(m.email.toLowerCase(), { fullName: m.fullName, customRole: m.customRole });
    }

    const targets: Array<{ email: string; name: string; role: string; hasNda: boolean; ndaStatus?: string }> = [];
    const currentEmail = context.user.email.toLowerCase();

    for (const u of allUsers) {
      const email = (u.email ?? '').toLowerCase();
      if (!email || email === currentEmail) continue;

      const userRole = u.role ?? 'Member';
      const member = memberByEmail.get(email);
      const customRoles = (member?.customRole ?? '').split(',').map(r => r.trim().toLowerCase()).filter(Boolean);
      const isVolunteer = customRoles.includes('volunteer');
      const isAdmin = userRole === 'Admin' || userRole === 'Super Admin';

      if (!isAdmin && !isVolunteer) continue;

      const ndaStatus = ndaByEmail.get(email);

      const roleParts: string[] = [];
      if (userRole === 'Super Admin') roleParts.push('Super Admin');
      else if (userRole === 'Admin') roleParts.push('Admin');
      if (isVolunteer) roleParts.push('Volunteer');
      const displayRole = roleParts.join(', ') || 'Member';

      targets.push({
        email,
        name: member?.fullName ?? u.firstName ?? email,
        role: displayRole,
        hasNda: !!ndaStatus,
        ndaStatus,
      });
    }

    targets.sort((a, b) => {
      if (a.hasNda !== b.hasNda) return a.hasNda ? 1 : -1;
      return a.name.localeCompare(b.name);
    });

    return { targets };
  },
});
