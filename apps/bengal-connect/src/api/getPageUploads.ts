import { z } from 'zod';
import { createEndpoint, PageConfigs, PageFields, FormSubmissions, Members } from 'zite-integrations-backend-sdk';

function parseRoles(raw?: string): string[] {
  try { return JSON.parse(raw ?? '[]') as string[]; } catch { return []; }
}

const uploadItemSchema = z.object({
  submissionId: z.string(),
  submittedByEmail: z.string(),
  submittedAt: z.string(),
  fieldLabel: z.string(),
  fieldKey: z.string(),
  fileUrl: z.string(),
  fileType: z.enum(['audio', 'video', 'unknown']),
});

export default createEndpoint({
  inputSchema: z.object({ slug: z.string() }),
  outputSchema: z.object({
    uploads: z.array(uploadItemSchema),
    hasAccess: z.boolean(),
  }),
  execute: async ({ input, context }) => {
    const pageResult = await PageConfigs.findOne({ filters: { slug: input.slug } });
    if (!pageResult || !pageResult.active) return { uploads: [], hasAccess: false };

    const allowedRoles = parseRoles(pageResult.allowedRoles);
    const isPublic = allowedRoles.includes('Public');

    // Determine access
    let hasAccess = isPublic;
    if (!hasAccess && context?.user) {
      if (context.user.role === 'Admin') {
        hasAccess = true;
      } else {
        const member = await Members.findOne({ filters: { email: context.user.email } });
        const userRoles = [context.user.role ?? 'Member', 'Public'];
        if (member?.customRole) {
          member.customRole.split(',').map((s: string) => s.trim()).filter(Boolean).forEach((r: string) => userRoles.push(r));
        }
        hasAccess = allowedRoles.length === 0 || allowedRoles.some(r => userRoles.includes(r));
      }
    }

    if (!hasAccess) return { uploads: [], hasAccess: false };

    // Get audio/video fields for this page
    const fieldsResult = await PageFields.findAll({ filters: { pageId: pageResult.id }, limit: 100 });
    const mediaFields = fieldsResult.records.filter(f => f.fieldType === 'upload_audio_video');
    if (mediaFields.length === 0) return { uploads: [], hasAccess: true };

    // Get all submissions for this page
    const subsResult = await FormSubmissions.findAll({ filters: { formId: pageResult.id }, limit: 500 });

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

      for (const field of mediaFields) {
        const url = responses[field.fieldKey ?? ''];
        if (url && url.startsWith('http')) {
          uploads.push({
            submissionId: sub.id,
            submittedByEmail: sub.submittedByEmail ?? '',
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
