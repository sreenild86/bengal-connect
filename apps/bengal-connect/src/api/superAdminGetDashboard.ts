import { z } from 'zod';
import { createEndpoint, Users, Members, AdminActivityLog, ZiteError } from 'zite-integrations-backend-sdk';

const userSchema = z.object({
  id: z.string(),
  email: z.string(),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  role: z.string().optional(),
  joinedAt: z.string().optional(),
  phone: z.string().optional(),
});

const activitySchema = z.object({
  id: z.string(),
  action: z.string(),
  actorName: z.string(),
  actorEmail: z.string(),
  actorRole: z.string(),
  actorPhone: z.string().optional(),
  targetType: z.string(),
  targetName: z.string(),
  details: z.string(),
  performedAt: z.string(),
});

export default createEndpoint({
  description: 'Super Admin dashboard: get all users with roles, activity log, and stats',
  authenticated: true,
  inputSchema: z.object({
    activityOffset: z.number().int().min(0).optional(),
    activityLimit: z.number().int().min(1).max(500).optional(),
  }),
  outputSchema: z.object({
    users: z.array(userSchema),
    activities: z.array(activitySchema),
    hasMoreActivities: z.boolean(),
    stats: z.object({
      totalUsers: z.number(),
      admins: z.number(),
      members: z.number(),
      superAdmins: z.number(),
      totalApprovedMembers: z.number(),
      pendingMembers: z.number(),
    }),
  }),
  execute: async ({ input, context }) => {
    if (context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Super Admins only' });
    }

    const limit = input.activityLimit ?? 200;
    const offset = input.activityOffset ?? 0;

    const [usersRes, activityRes, membersRes] = await Promise.all([
      Users.findAll({ limit: 2000 }),
      AdminActivityLog.findAll({ limit, offset }),
      Members.findAll({ fields: ['id', 'status', 'email', 'phone', 'fullName', 'customRole'], limit: 2000 }),
    ]);

    // Build email -> phone lookup from members
    const phoneByEmail: Record<string, string> = {};
    for (const m of membersRes.records) {
      if (m.email && m.phone) phoneByEmail[m.email.toLowerCase()] = m.phone;
    }

    const users = usersRes.records;
    const admins = users.filter(u => u.role === 'Admin').length;
    const superAdmins = users.filter(u => u.role === 'Super Admin').length;
    const memberCount = users.filter(u => u.role === 'Member').length;
    const approvedMembers = membersRes.records.filter(m => m.status === 'Approved').length;
    const pendingMembers = membersRes.records.filter(m => m.status === 'Pending').length;

    // Build email -> customRole lookup
    const customRoleByEmail: Record<string, string> = {};
    for (const m of membersRes.records) {
      if (m.email && m.customRole) customRoleByEmail[m.email.toLowerCase()] = m.customRole;
    }

    const isSuperAdmin = context.user.role === 'Super Admin';
    let isTrusted = isSuperAdmin;
    if (!isTrusted) {
      const mem = await Members.findOne({ filters: { email: context.user.email }, fields: ['customRole'] });
      const roles = (mem?.customRole ?? '').split(',').map(r => r.trim().toLowerCase());
      isTrusted = roles.includes('pda');
    }
    const maskEmail = (e: string) => isTrusted ? e : (e ? e.replace(/(.{2}).*(@.*)/, '$1•••$2') : '');
    const maskPhone = (p: string) => isTrusted ? p : (p ? p.replace(/.(?=.{4})/g, '•') : '');

    const activities = activityRes.records
      .sort((a, b) => new Date(b.performedAt ?? '').getTime() - new Date(a.performedAt ?? '').getTime())
      .map(a => ({
        id: a.id,
        action: a.action ?? '',
        actorName: a.actorName ?? '',
        actorEmail: maskEmail(a.actorEmail ?? ''),
        actorRole: a.actorRole ?? '',
        actorPhone: maskPhone(phoneByEmail[(a.actorEmail ?? '').toLowerCase()] ?? ''),
        targetType: a.targetType ?? '',
        targetName: a.targetName ?? '',
        details: a.details ?? '',
        performedAt: a.performedAt ?? '',
      }));

    return {
      users: users.map(u => ({
        id: u.id,
        email: maskEmail(u.email ?? ''),
        firstName: u.firstName,
        lastName: u.lastName,
        role: u.role,
        joinedAt: u.joinedAt,
        phone: maskPhone(phoneByEmail[(u.email ?? '').toLowerCase()] ?? ''),
      })),
      activities,
      hasMoreActivities: activityRes.hasMore,
      stats: {
        totalUsers: users.length,
        admins,
        members: memberCount,
        superAdmins,
        totalApprovedMembers: approvedMembers,
        pendingMembers,
      },
    };
  },
});
