import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { paginateAll } from '../lib/dbHelpers';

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
    await enrichCurrentUser(context);
    if (context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Super Admins only' });
    }

    const limit = input.activityLimit ?? 200;
    const offset = input.activityOffset ?? 0;

    // Paginate through all users and members
    const [allUsers, activityRes, allMembers] = await Promise.all([
      paginateAll(({ offset: o, limit: l }) => zite.users.findAll({ limit: l, offset: o })),
      zite.adminActivityLog.findAll({ limit, offset }),
      paginateAll(({ offset: o, limit: l }) => zite.members.findAll({ fields: ['id', 'status', 'email', 'phone', 'fullName', 'customRole'], limit: l, offset: o })),
    ]);

    const phoneByEmail: Record<string, string> = {};
    for (const m of allMembers) {
      if (m.email && m.phone) phoneByEmail[m.email.toLowerCase()] = m.phone;
    }

    const admins = allUsers.filter(u => u.role === 'Admin').length;
    const superAdmins = allUsers.filter(u => u.role === 'Super Admin').length;
    const memberCount = allUsers.filter(u => u.role === 'Member').length;
    const approvedMembers = allMembers.filter(m => m.status === 'Approved').length;
    const pendingMembers = allMembers.filter(m => m.status === 'Pending').length;

    const isTrusted = true; // Super Admin always trusted
    const maskEmailFn = (e: string) => isTrusted ? e : (e ? e.replace(/(.{2}).*(@.*)/, '$1•••$2') : '');
    const maskPhoneFn = (p: string) => isTrusted ? p : (p ? p.replace(/.(?=.{4})/g, '•') : '');

    const activities = activityRes.records
      .sort((a, b) => new Date(b.performedAt ?? '').getTime() - new Date(a.performedAt ?? '').getTime())
      .map(a => ({
        id: a.id,
        action: a.action ?? '',
        actorName: a.actorName ?? '',
        actorEmail: maskEmailFn(a.actorEmail ?? ''),
        actorRole: a.actorRole ?? '',
        actorPhone: maskPhoneFn(phoneByEmail[(a.actorEmail ?? '').toLowerCase()] ?? ''),
        targetType: a.targetType ?? '',
        targetName: a.targetName ?? '',
        details: a.details ?? '',
        performedAt: a.performedAt ?? '',
      }));

    return {
      users: allUsers.map(u => ({
        id: u.id,
        email: maskEmailFn(u.email ?? ''),
        firstName: u.firstName,
        lastName: u.lastName,
        role: u.role,
        joinedAt: u.joinedAt,
        phone: maskPhoneFn(phoneByEmail[(u.email ?? '').toLowerCase()] ?? ''),
      })),
      activities,
      hasMoreActivities: activityRes.hasMore,
      stats: {
        totalUsers: allUsers.length,
        admins,
        members: memberCount,
        superAdmins,
        totalApprovedMembers: approvedMembers,
        pendingMembers,
      },
    };
  },
});
