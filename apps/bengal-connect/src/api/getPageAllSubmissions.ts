import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

function parseRoles(raw?: string): string[] {
  try { return JSON.parse(raw ?? '[]') as string[]; } catch { return []; }
}

const responseFieldSchema = z.object({
  fieldKey: z.string(),
  fieldLabel: z.string(),
  fieldType: z.string(),
  value: z.string(),
});

const submissionSchema = z.object({
  id: z.string(),
  submittedAt: z.string(),
  submittedByUserId: z.string(),
  isOwnSubmission: z.boolean(), // server-computed — no email exposed
  memberName: z.string(),
  memberPhotoUrl: z.string(),
  locked: z.boolean(),
  fields: z.array(responseFieldSchema),
});

export default createEndpoint({
  description: 'Get all submissions across all members for a custom page (shared board)',
  authenticated: true,
  inputSchema: z.object({ slug: z.string() }),
  outputSchema: z.object({
    pageId: z.string(),
    submissions: z.array(submissionSchema),
    hasAccess: z.boolean(),
  }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    const pageResult = await zite.pageConfigs.findOne({ filters: { slug: input.slug } });
    if (!pageResult || !pageResult.active) return { pageId: '', submissions: [], hasAccess: false };

    const allowedRoles = parseRoles(pageResult.allowedRoles);
    const isPublic = allowedRoles.includes('Public');

    let hasAccess = isPublic;
    if (!hasAccess && context?.user) {
      if ((context.user.role === 'Admin' || context.user.role === 'Super Admin')) {
        hasAccess = true;
      } else {
        const viewer = await zite.members.findOne({ filters: { email: context.user.email } });
        const viewerRoles = [context.user.role ?? 'Member'];
        if (viewer?.customRole) {
          viewer.customRole.split(',').map((s: string) => s.trim()).filter(Boolean).forEach((r: string) => viewerRoles.push(r));
        }
        hasAccess = allowedRoles.length === 0 || allowedRoles.some(r => viewerRoles.includes(r));
      }
    }
    if (!hasAccess) return { pageId: pageResult.id, submissions: [], hasAccess: false };

    // Get page fields for mapping
    const fieldsResult = await zite.pageFields.findAll({ filters: { pageId: pageResult.id }, limit: 100 });
    const pageFields = fieldsResult.records.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

    // Get all submissions for this page
    const subsResult = await zite.formSubmissions.findAll({ filters: { formId: pageResult.id }, limit: 200 });
    const rawSubs = subsResult.records.sort((a, b) =>
      new Date(b.submittedAt ?? '').getTime() - new Date(a.submittedAt ?? '').getTime()
    );

    // Build member map from unique emails
    const emails = [...new Set(rawSubs.map(s => s.submittedByEmail).filter(Boolean))] as string[];
    const memberMap = new Map<string, { name: string; photoUrl: string }>();
    if (emails.length > 0) {
      const membersResult = await zite.members.findAll({ limit: 500 });
      membersResult.records.forEach(m => {
        if (m.email) {
          memberMap.set(m.email, {
            name: m.fullName ?? m.email ?? 'Member',
            photoUrl: m.profilePhoto?.[0]?.url ?? '',
          });
        }
      });
    }

    const submissions: z.infer<typeof submissionSchema>[] = rawSubs
      .map(sub => {
        let responses: Record<string, string> = {};
        try { responses = JSON.parse(sub.responses ?? '{}') as Record<string, string>; } catch { /* empty */ }
        const fields = pageFields
          .map(f => ({
            fieldKey: f.fieldKey ?? '',
            fieldLabel: f.fieldLabel ?? '',
            fieldType: f.fieldType ?? '',
            value: responses[f.fieldKey ?? ''] ?? '',
          }))
          .filter(f => f.value);
        const member = memberMap.get(sub.submittedByEmail ?? '');
        const callerUserId = context?.user?.id ?? null;
        const callerEmail = context?.user?.email ?? null;
        const isOwnSubmission =
          (callerUserId !== null && sub.submittedByUserId === callerUserId) ||
          (callerEmail !== null && sub.submittedByEmail === callerEmail);
        return {
          id: sub.id,
          submittedAt: sub.submittedAt ?? '',
          submittedByUserId: sub.submittedByUserId ?? '',
          isOwnSubmission,
          memberName: member?.name ?? 'Member',
          memberPhotoUrl: member?.photoUrl ?? '',
          locked: sub.locked ?? false,
          fields,
        };
      })
      .filter(s => s.fields.length > 0);

    return { pageId: pageResult.id, submissions, hasAccess: true };
  },
});
