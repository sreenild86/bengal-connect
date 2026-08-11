import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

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
    await enrichCurrentUser(context);
    if (context.user.role !== 'Super Admin')
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Super Admin only' });

    // Fetch only Admin and Super Admin users (not all users)
    const [adminUsers, superAdminUsers, volunteerMembers, ndasResult] = await Promise.all([
      zite.users.findAll({ filters: { role: 'Admin' }, limit: 500 }),
      zite.users.findAll({ filters: { role: 'Super Admin' }, limit: 500 }),
      zite.members.findAll({
        filters: { status: 'Approved', customRole: { contains: 'Volunteer' } },
        limit: 500,
        fields: ['email', 'fullName', 'customRole'],
      }),
      zite.ndaAgreements.findAll({ limit: 2000, fields: ['memberEmail', 'status'] }),
    ]);

    const ndaByEmail = new Map<string, string>();
    for (const nda of ndasResult.records) {
      if (nda.memberEmail) ndaByEmail.set(nda.memberEmail.toLowerCase(), nda.status ?? 'Pending');
    }

    // Collect all admin/super-admin emails
    const allAdminUsers = [...adminUsers.records, ...superAdminUsers.records];
    const memberByEmail = new Map<string, { fullName?: string; customRole?: string }>();
    for (const m of volunteerMembers.records) {
      if (m.email) memberByEmail.set(m.email.toLowerCase(), { fullName: m.fullName, customRole: m.customRole });
    }

    const targets: Array<{ email: string; name: string; role: string; hasNda: boolean; ndaStatus?: string }> = [];
    const currentEmail = context.user.email.toLowerCase();
    const seen = new Set<string>();

    // Add all admin/super admin users
    for (const u of allAdminUsers) {
      const email = (u.email ?? '').toLowerCase();
      if (!email || email === currentEmail || seen.has(email)) continue;
      seen.add(email);

      const userRole = u.role ?? 'Member';
      const member = memberByEmail.get(email);
      const customRoles = (member?.customRole ?? '').split(',').map(r => r.trim().toLowerCase()).filter(Boolean);
      const isVolunteer = customRoles.includes('volunteer');

      const roleParts: string[] = [];
      if (userRole === 'Super Admin') roleParts.push('Super Admin');
      else if (userRole === 'Admin') roleParts.push('Admin');
      if (isVolunteer) roleParts.push('Volunteer');

      const ndaStatus = ndaByEmail.get(email);
      targets.push({
        email,
        name: member?.fullName ?? u.firstName ?? email,
        role: roleParts.join(', ') || 'Member',
        hasNda: !!ndaStatus,
        ndaStatus,
      });
    }

    // Add volunteer members who aren't already admin/super admin
    for (const m of volunteerMembers.records) {
      const email = (m.email ?? '').toLowerCase();
      if (!email || email === currentEmail || seen.has(email)) continue;
      seen.add(email);

      const ndaStatus = ndaByEmail.get(email);
      targets.push({
        email,
        name: m.fullName ?? email,
        role: 'Volunteer',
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
