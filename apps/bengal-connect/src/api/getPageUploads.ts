import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

function parseRoles(raw?: string): string[] {
  try { return JSON.parse(raw ?? '[]') as string[]; } catch { return []; }
}

const uploadItemSchema = z.object({
  submissionId: z.string(),
  uploaderName: z.string(),   // member full name — no email exposed
  isOwnUpload: z.boolean(),   // server-computed
  submittedAt: z.string(),
  fieldLabel: z.string(),
  fieldKey: z.string(),
  fileUrl: z.string(),
  fileType: z.enum(['audio', 'video', 'unknown']),
});

export default createEndpoint({
  authenticated: true,
  inputSchema: z.object({ slug: z.string() }),
  outputSchema: z.object({
    uploads: z.array(uploadItemSchema),
    hasAccess: z.boolean(),
  }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    const pageResult = await zite.pageConfigs.findOne({ filters: { slug: input.slug } });
    if (!pageResult || !pageResult.active) return { uploads: [], hasAccess: false };

    const allowedRoles = parseRoles(pageResult.allowedRoles);
    const isPublic = allowedRoles.includes('Public');

    // Determine access
    let hasAccess = isPublic;
    if (!hasAccess && context?.user) {
      if ((context.user.role === 'Admin' || context.user.role === 'Super Admin')) {
        hasAccess = true;
      } else {
        const member = await zite.members.findOne({ filters: { email: context.user.email } });
        const userRoles = [context.user.role ?? 'Member', 'Public'];
        if (member?.customRole) {
          member.customRole.split(',').map((s: string) => s.trim()).filter(Boolean).forEach((r: string) => userRoles.push(r));
        }
        hasAccess = allowedRoles.length === 0 || allowedRoles.some(r => userRoles.includes(r));
      }
    }

    if (!hasAccess) return { uploads: [], hasAccess: false };

    // Get audio/video fields for this page
    const fieldsResult = await zite.pageFields.findAll({ filters: { pageId: pageResult.id }, limit: 100 });
    const mediaFields = fieldsResult.records.filter(f => f.fieldType === 'upload_audio_video');
    if (mediaFields.length === 0) return { uploads: [], hasAccess: true };

    // Get all submissions for this page
    const subsResult = await zite.formSubmissions.findAll({ filters: { formId: pageResult.id }, limit: 500 });

    // Build email → member name map (no emails leave the server)
    const callerEmail = context?.user?.email?.toLowerCase() ?? null;
    const callerUserId = context?.user?.id ?? null;
    const uniqueEmails = [...new Set(subsResult.records.map(s => s.submittedByEmail).filter(Boolean))] as string[];
    const memberNameMap = new Map<string, string>();
    if (uniqueEmails.length > 0) {
      const membersRes = await zite.members.findAll({ limit: 500, fields: ['email', 'fullName'] });
      for (const m of membersRes.records) {
        if (m.email) memberNameMap.set(m.email.toLowerCase(), m.fullName ?? 'Member');
      }
    }

    const AUDIO_EXTS = ['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac'];
    const VIDEO_EXTS = ['mp4', 'webm', 'mov', 'avi', 'mkv'];

    const getFileType = (url: string): 'audio' | 'video' | 'unknown' => {
      const ext = url.split('.').pop()?.toLowerCase().split('?')[0] ?? '';
      if (AUDIO_EXTS.includes(ext)) return 'audio';
      if (VIDEO_EXTS.includes(ext)) return 'video';
      return 'unknown';
    };

    const uploads: z.infer<typeof uploadItemSchema>[] = [];

    for (const sub of subsResult.records) {
      let responses: Record<string, string> = {};
      try { responses = JSON.parse(sub.responses ?? '{}') as Record<string, string>; } catch { continue; }

      const subEmail = (sub.submittedByEmail ?? '').toLowerCase();
      const isOwnUpload =
        (callerEmail !== null && subEmail === callerEmail) ||
        (callerUserId !== null && sub.submittedByUserId === callerUserId);
      const uploaderName = memberNameMap.get(subEmail) ?? 'Member';

      for (const field of mediaFields) {
        const url = responses[field.fieldKey ?? ''];
        if (url && url.startsWith('https://')) {
          uploads.push({
            submissionId: sub.id,
            uploaderName,
            isOwnUpload,
            submittedAt: sub.submittedAt ?? '',
            fieldLabel: field.fieldLabel ?? '',
            fieldKey: field.fieldKey ?? '',
            fileUrl: url,
            fileType: getFileType(url),
          });
        }
      }
    }

    // Sort newest first
    uploads.sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());

    return { uploads, hasAccess: true };
  },
});
