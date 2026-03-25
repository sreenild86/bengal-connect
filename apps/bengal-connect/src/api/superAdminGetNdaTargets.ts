import { z } from 'zod';
import { createEndpoint, Users, Members, NdaAgreements, ZiteError } from 'zite-integrations-backend-sdk';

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

    // Get all users (paginate), members with roles, and existing NDAs
    const [membersRes, ndasRes] = await Promise.all([
      Members.findAll({ filters: { status: 'Approved' }, limit: 2000, fields: ['email', 'fullName', 'customRole'] }),
      NdaAgreements.findAll({ limit: 2000, fields: ['memberEmail', 'status'] }),
    ]);

    // Paginate through ALL users to ensure none are missed
    const allUsers: Awaited<ReturnType<typeof Users.findAll>>['records'] = [];
    let offset = 0;
    let hasMore = true;
    while (hasMore) {
      const batch = await Users.findAll({ limit: 500, offset });
      allUsers.push(...batch.records);
      hasMore = batch.hasMore;
      offset += batch.records.length;
    }

    const ndaByEmail = new Map<string, string>();
    for (const nda of ndasRes.records) {
      if (nda.memberEmail) ndaByEmail.set(nda.memberEmail.toLowerCase(), nda.status ?? 'Pending');
    }

    const memberByEmail = new Map<string, { fullName?: string; customRole?: string }>();
    for (const m of membersRes.records) {
      if (m.email) memberByEmail.set(m.email.toLowerCase(), { fullName: m.fullName, customRole: m.customRole });
    }

    const targets: Array<{ email: string; name: string; role: string; hasNda: boolean; ndaStatus?: string }> = [];
    const currentEmail = context.user.email.toLowerCase();

    for (const u of allUsers) {
      const email = (u.email ?? '').toLowerCase();
      if (!email) continue;

      // Skip the current Super Admin (the one dispatching)
      if (email === currentEmail) continue;

      const userRole = u.role ?? 'Member';
      const member = memberByEmail.get(email);
      const customRoles = (member?.customRole ?? '').split(',').map(r => r.trim().toLowerCase()).filter(Boolean);
      const isVolunteer = customRoles.includes('volunteer');
      const isAdmin = userRole === 'Admin' || userRole === 'Super Admin';

      // Include Admins, Super Admins (except self), and Volunteers
      if (!isAdmin && !isVolunteer) continue;

      const ndaStatus = ndaByEmail.get(email);

      // Build display role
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

    // Sort: no NDA first, then by name
    targets.sort((a, b) => {
      if (a.hasNda !== b.hasNda) return a.hasNda ? 1 : -1;
      return a.name.localeCompare(b.name);
    });

    return { targets };
  },
});
