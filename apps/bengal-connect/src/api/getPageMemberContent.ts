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
  locked: z.boolean(),
  fields: z.array(responseFieldSchema),
});

const memberProfileSchema = z.object({
  id: z.string(),
  fullName: z.string(),
  profession: z.string(),
  hometown: z.string(),
  neighborhood: z.string(),
  aboutMe: z.string(),
  interests: z.array(z.string()),
  profilePhotoUrl: z.string(),
  customRoles: z.array(z.string()),
  registeredAt: z.string(),
});

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({ slug: z.string(), memberId: z.string() }),
  outputSchema: z.object({
    member: memberProfileSchema.nullable(),
    submissions: z.array(submissionSchema),
    hasAccess: z.boolean(),
  }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    const pageResult = await zite.pageConfigs.findOne({ filters: { slug: input.slug } });
    if (!pageResult || !pageResult.active) return { member: null, submissions: [], hasAccess: false };

    const allowedRoles = parseRoles(pageResult.allowedRoles);
    const isPublic = allowedRoles.includes('Public');

    // Check viewer access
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
    if (!hasAccess) return { member: null, submissions: [], hasAccess: false };

    // Get the target member
    const m = await zite.members.findOne({ id: input.memberId });
    if (!m) return { member: null, submissions: [], hasAccess: true };

    const member: z.infer<typeof memberProfileSchema> = {
      id: m.id,
      fullName: m.fullName ?? '',
      profession: m.profession ?? '',
      hometown: m.hometown ?? '',
      neighborhood: m.neighborhoodInBengaluru ?? '',
      aboutMe: m.aboutMe ?? '',
      interests: (m.interests ?? []) as string[],
      profilePhotoUrl: (m.profilePhoto?.[0]?.url) ?? '',
      customRoles: (m.customRole ?? '').split(',').map((s: string) => s.trim()).filter(Boolean),
      registeredAt: m.registeredAt ?? '',
    };

    // Get page fields
    const fieldsResult = await zite.pageFields.findAll({ filters: { pageId: pageResult.id }, limit: 100 });
    const pageFields = fieldsResult.records.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

    // Get member's submissions for this page
    const subsResult = await zite.formSubmissions.findAll({
      filters: { formId: pageResult.id, submittedByEmail: m.email },
      limit: 20,
    });

    const submissions: z.infer<typeof submissionSchema>[] = subsResult.records
      .sort((a, b) => new Date(b.submittedAt ?? '').getTime() - new Date(a.submittedAt ?? '').getTime())
      .map(sub => {
        let responses: Record<string, string> = {};
        try { responses = JSON.parse(sub.responses ?? '{}') as Record<string, string>; } catch { /* empty */ }
        const fields = pageFields
          .map(f => ({ fieldKey: f.fieldKey ?? '', fieldLabel: f.fieldLabel ?? '', fieldType: f.fieldType ?? '', value: responses[f.fieldKey ?? ''] ?? '' }))
          .filter(f => f.value);
        return { id: sub.id, submittedAt: sub.submittedAt ?? '', locked: sub.locked ?? false, fields };
      })
      .filter(s => s.fields.length > 0);

    return { member, submissions, hasAccess: true };
  },
});
