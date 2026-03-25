import { z } from 'zod';
import { createEndpoint, Users, Members, AdminActivityLog, ZiteError } from 'zite-integrations-backend-sdk';

const userSchema = z.object({
  id: z.string(),
  email: z.string(),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  role: z.string().optional(),
  joinedAt: z.string().optional(),
});

const activitySchema = z.object({
  id: z.string(),
  action: z.string(),
  actorName: z.string(),
  actorEmail: z.string(),
  actorRole: z.string(),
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
    activityLimit: z.number().int().min(1).max(100).optional(),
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

    const limit = input.activityLimit ?? 50;
    const offset = input.activityOffset ?? 0;

    const [usersRes, activityRes, membersRes] = await Promise.all([
      Users.findAll({ limit: 2000 }),
      AdminActivityLog.findAll({ limit, offset }),
      Members.findAll({ fields: ['id', 'status'], limit: 2000 }),
    ]);

    const users = usersRes.records;
    const admins = users.filter(u => u.role === 'Admin').length;
    const superAdmins = users.filter(u => u.role === 'Super Admin').length;
    const memberCount = users.filter(u => u.role === 'Member').length;
    const approvedMembers = membersRes.records.filter(m => m.status === 'Approved').length;
    const pendingMembers = membersRes.records.filter(m => m.status === 'Pending').length;

    const activities = activityRes.records
      .sort((a, b) => new Date(b.performedAt ?? '').getTime() - new Date(a.performedAt ?? '').getTime())
      .map(a => ({
        id: a.id,
        action: a.action ?? '',
        actorName: a.actorName ?? '',
        actorEmail: a.actorEmail ?? '',
        actorRole: a.actorRole ?? '',
        targetType: a.targetType ?? '',
        targetName: a.targetName ?? '',
        details: a.details ?? '',
        performedAt: a.performedAt ?? '',
      }));

    return {
      users: users.map(u => ({
        id: u.id,
        email: u.email ?? '',
        firstName: u.firstName,
        lastName: u.lastName,
        role: u.role,
        joinedAt: u.joinedAt,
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
