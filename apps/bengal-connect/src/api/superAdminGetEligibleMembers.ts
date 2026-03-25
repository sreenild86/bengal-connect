import { z } from 'zod';
import { createEndpoint, Members, CustomRoles, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  authenticated: true,
  description: 'Get approved BBB members who have custom roles assigned (set via Admin Panel Role Management)',
  inputSchema: z.object({
    roleFilter: z.string().optional(),
  }),
  outputSchema: z.object({
    members: z.array(z.object({
      id: z.string(),
      name: z.string(),
      email: z.string(),
      phone: z.string(),
      roles: z.array(z.string()),
      profilePhoto: z.string(),
    })),
    availableRoles: z.array(z.object({
      name: z.string(),
      color: z.string(),
    })),
  }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Super Admin only' });
    }

    // Only these roles are eligible for the Member Lists
    const ELIGIBLE_ROLES = ['Cricket Champions', 'Cricket Runners', 'Badminton Finalists', 'Event Performers'];

    // Get all custom role definitions, filtered to eligible ones
    const { records: roleDefs } = await CustomRoles.findAll({ limit: 200 });
    const availableRoles = roleDefs
      .map(r => ({ name: r.roleName ?? '', color: r.color ?? 'gray' }))
      .filter(r => ELIGIBLE_ROLES.includes(r.name));

    // Get members who have customRole set
    // If filtering by a specific role, use contains filter
    const { records: allMembers } = await Members.findAll({
      filters: { status: 'Approved' },
      limit: 2000,
      fields: ['fullName', 'email', 'phone', 'customRole', 'profilePhoto'],
    });

    // Filter to only members who have at least one eligible role
    const safeMembers = allMembers ?? [];
    let membersWithRoles = safeMembers.filter(m => {
      if (!m.customRole) return false;
      const roles = String(m.customRole).split(',').map(s => s.trim());
      return roles.some(r => ELIGIBLE_ROLES.includes(r));
    });

    // Apply role filter client-side
    if (input.roleFilter && input.roleFilter !== 'all') {
      membersWithRoles = membersWithRoles.filter(m => {
        const roles = String(m.customRole ?? '').split(',').map(s => s.trim());
        return roles.includes(input.roleFilter!);
      });
    }

    return {
      members: membersWithRoles.map(m => ({
        id: m.id,
        name: m.fullName ?? '',
        email: m.email ?? '',
        phone: m.phone ?? '',
        roles: String(m.customRole ?? '').split(',').map(s => s.trim()).filter(r => ELIGIBLE_ROLES.includes(r)),
        profilePhoto: Array.isArray(m.profilePhoto) ? (m.profilePhoto[0]?.url ?? '') : '',
      })),
      availableRoles,
    };
  },
});
