import { z } from 'zod';
import { createEndpoint, PageConfigs, Members, PageChatMessages } from 'zite-integrations-backend-sdk';

const MEMBER_DIRECTORY_SLUG = 'member-directory';
const MEMBER_DIRECTORY_PAGE_ID = '__member-directory__';

function parseRoles(raw?: string): string[] {
  try { return JSON.parse(raw ?? '[]') as string[]; } catch { return []; }
}

const messageSchema = z.object({
  id: z.string(),
  content: z.string(),
  senderEmail: z.string(),
  senderName: z.string(),
  senderPhotoUrl: z.string(),
  senderUserId: z.string(),
  sentAt: z.string(),
});

export default createEndpoint({
  description: 'Get chat messages for a custom page (access-controlled)',
  inputSchema: z.object({ slug: z.string(), limit: z.number().optional() }),
  outputSchema: z.object({
    messages: z.array(messageSchema),
    hasAccess: z.boolean(),
    pageId: z.string(),
  }),
  execute: async ({ input, context }) => {
    // Special case: Member Directory chat — open to all approved logged-in members
    if (input.slug === MEMBER_DIRECTORY_SLUG) {
      if (!context?.user) return { messages: [], hasAccess: false, pageId: MEMBER_DIRECTORY_PAGE_ID };

      let hasAccess = context.user.role === 'Admin';
      if (!hasAccess) {
        const member = await Members.findOne({ filters: { email: context.user.email } });
        hasAccess = member?.status === 'Approved';
      }
      if (!hasAccess) return { messages: [], hasAccess: false, pageId: MEMBER_DIRECTORY_PAGE_ID };

      const { records } = await PageChatMessages.findAll({
        filters: { pageId: MEMBER_DIRECTORY_PAGE_ID },
        limit: input.limit ?? 200,
      });
      const messages = records
        .sort((a, b) => new Date(a.sentAt ?? '').getTime() - new Date(b.sentAt ?? '').getTime())
        .map(m => ({
          id: m.id,
          content: m.messageContent ?? '',
          senderEmail: m.senderEmail ?? '',
          senderName: m.senderName ?? '',
          senderPhotoUrl: m.senderPhotoUrl ?? '',
          senderUserId: m.senderUserId ?? '',
          sentAt: m.sentAt ?? '',
        }))
        .filter(m => m.content);
      return { messages, hasAccess: true, pageId: MEMBER_DIRECTORY_PAGE_ID };
    }

    const page = await PageConfigs.findOne({ filters: { slug: input.slug } });
    if (!page || !page.active) return { messages: [], hasAccess: false, pageId: '' };

    const allowedRoles = parseRoles(page.allowedRoles);
    const isPublic = allowedRoles.includes('Public');

    let hasAccess = isPublic;
    if (!hasAccess && context?.user) {
      if (context.user.role === 'Admin') {
        hasAccess = true;
      } else {
        const viewer = await Members.findOne({ filters: { email: context.user.email } });
        const viewerRoles = [context.user.role ?? 'Member'];
        if (viewer?.customRole) {
          viewer.customRole.split(',').map((s: string) => s.trim()).filter(Boolean).forEach((r: string) => viewerRoles.push(r));
        }
        hasAccess = allowedRoles.length === 0 || allowedRoles.some(r => viewerRoles.includes(r));
      }
    }
    if (!hasAccess) return { messages: [], hasAccess: false, pageId: page.id };

    const { records } = await PageChatMessages.findAll({
      filters: { pageId: page.id },
      limit: input.limit ?? 200,
    });

    const messages: z.infer<typeof messageSchema>[] = records
      .sort((a, b) => new Date(a.sentAt ?? '').getTime() - new Date(b.sentAt ?? '').getTime())
      .map(m => ({
        id: m.id,
        content: m.messageContent ?? '',
        senderEmail: m.senderEmail ?? '',
        senderName: m.senderName ?? '',
        senderPhotoUrl: m.senderPhotoUrl ?? '',
        senderUserId: m.senderUserId ?? '',
        sentAt: m.sentAt ?? '',
      }))
      .filter(m => m.content);

    return { messages, hasAccess: true, pageId: page.id };
  },
});
