import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { isAdminRole, lc } from '../lib/matchLabServer';

export default createEndpoint({
  description: 'Admin overview of Match Lab: participants, matches, prompts and reports',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    participants: z.array(z.object({ email: z.string(), name: z.string(), gender: z.string(), active: z.boolean(), hobbies: z.array(z.string()) })),
    matches: z.array(z.object({
      id: z.string(), matchNo: z.number(), weekLabel: z.string(), aName: z.string(), bName: z.string(), aEmail: z.string(), bEmail: z.string(),
      score: z.number(), sharedHighlights: z.string(), status: z.string(), aDecision: z.string(), bDecision: z.string(),
      aReason: z.string(), bReason: z.string(), adminNote: z.string(), created: z.string(),
    })),
    prompts: z.array(z.object({ id: z.string(), week: z.string(), title: z.string(), prompt: z.string(), active: z.boolean() })),
    reports: z.array(z.object({ id: z.string(), reportNo: z.number(), matchId: z.string(), reporterEmail: z.string(), reason: z.string(), details: z.string(), status: z.string(), reportedAt: z.string() })),
  }),
  execute: async ({ context }) => {
    await enrichCurrentUser(context);
    if (!isAdminRole(context.user.role)) throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    const [p, m, pr, r] = await Promise.all([
      zite.matchLabProfiles.findAll({ limit: 2000 }),
      zite.matchLabMatches.findAll({ limit: 2000 }),
      zite.matchLabPrompts.findAll({ limit: 200 }),
      zite.matchLabReports.findAll({ limit: 500 }),
    ]);
    const nameOf = new Map(p.records.map(x => [lc(x.memberEmail), x.displayName ?? '']));
    return {
      participants: p.records.map(x => ({ email: x.memberEmail ?? '', name: x.displayName ?? '', gender: x.gender ?? '', active: !!x.active, hobbies: x.hobbies ?? [] })),
      matches: m.records.map(x => ({
        id: x.id, matchNo: x.matchNo ?? 0, weekLabel: x.weekLabel ?? '',
        aName: nameOf.get(lc(x.memberAEmail)) ?? '', bName: nameOf.get(lc(x.memberBEmail)) ?? '',
        aEmail: x.memberAEmail ?? '', bEmail: x.memberBEmail ?? '', score: x.score ?? 0, sharedHighlights: x.sharedHighlights ?? '',
        status: x.status ?? '', aDecision: x.memberADecision ?? 'Pending', bDecision: x.memberBDecision ?? 'Pending',
        aReason: x.memberAReason ?? '', bReason: x.memberBReason ?? '', adminNote: x.adminNote ?? '', created: x.created ?? '',
      })).sort((a, b) => b.matchNo - a.matchNo),
      prompts: pr.records.map(x => ({ id: x.id, week: x.week ?? 'Week 1', title: x.title ?? '', prompt: x.prompt ?? '', active: !!x.active }))
        .sort((a, b) => a.week.localeCompare(b.week)),
      reports: r.records.map(x => ({ id: x.id, reportNo: x.reportNo ?? 0, matchId: x.matchId ?? '', reporterEmail: x.reporterEmail ?? '', reason: x.reason ?? '', details: x.details ?? '', status: x.status ?? 'Open', reportedAt: x.reportedAt ?? '' }))
        .sort((a, b) => b.reportNo - a.reportNo),
    };
  },
});
