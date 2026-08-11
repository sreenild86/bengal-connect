import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

const MEMBER_DIRECTORY_SLUG = 'member-directory';
const MEMBER_DIRECTORY_PAGE_ID = '__member-directory__';

function parseRoles(raw?: string): string[] {
  try { return JSON.parse(raw ?? '[]') as string[]; } catch { return []; }
}

const messageSchema = z.object({
  id: z.string(),
  content: z.string(),
  senderName: z.string(),
  senderPhotoUrl: z.string(),
  senderUserId: z.string(),
  sentAt: z.string(),
  isOwnMessage: z.boolean(), // server-computed — no email exposed to client
});

export default createEndpoint({
  description: 'Get chat messages for a custom page (access-controlled)',
  authenticated: true,
  inputSchema: z.object({ slug: z.string(), limit: z.number().int().min(1).max(500).optional() }),
  outputSchema: z.object({
    messages: z.array(messageSchema),
    hasAccess: z.boolean(),
    pageId: z.string(),
  }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    const callerUserId = context?.user?.id ?? null;
    const callerEmail = context?.user?.email ?? null;

    const toMessage = (m: {
      id: string;
      messageContent?: string | null;
      senderName?: string | null;
      senderPhotoUrl?: string | null;
      senderUserId?: string | null;
      senderEmail?: string | null;
      sentAt?: string | null;
    }): z.infer<typeof messageSchema> => ({
      id: m.id,
      content: m.messageContent ?? '',
      senderName: m.senderName ?? '',
      senderPhotoUrl: m.senderPhotoUrl ?? '',
      senderUserId: m.senderUserId ?? '',
      sentAt: m.sentAt ?? '',
      isOwnMessage:
        (callerUserId !== null && m.senderUserId === callerUserId) ||
        (callerEmail !== null && m.senderEmail === callerEmail),
    });

    // Special case: Member Directory chat — open to all approved logged-in members
    if (input.slug === MEMBER_DIRECTORY_SLUG) {
      if (!context?.user) return { messages: [], hasAccess: false, pageId: MEMBER_DIRECTORY_PAGE_ID };

      let hasAccess = (context.user.role === 'Admin' || context.user.role === 'Super Admin');
      if (!hasAccess) {
        const member = await zite.members.findOne({ filters: { email: context.user.email } });
        hasAccess = member?.status === 'Approved';
      }
      if (!hasAccess) return { messages: [], hasAccess: false, pageId: MEMBER_DIRECTORY_PAGE_ID };

      const { records } = await zite.pageChatMessages.findAll({
        filters: { pageId: MEMBER_DIRECTORY_PAGE_ID },
        limit: input.limit ?? 200,
      });
      const messages = records
        .sort((a, b) => new Date(a.sentAt ?? '').getTime() - new Date(b.sentAt ?? '').getTime())
        .map(toMessage)
        .filter(m => m.content);
      return { messages, hasAccess: true, pageId: MEMBER_DIRECTORY_PAGE_ID };
    }

    const page = await zite.pageConfigs.findOne({ filters: { slug: input.slug } });
    if (!page || !page.active) return { messages: [], hasAccess: false, pageId: '' };

    const allowedRoles = parseRoles(page.allowedRoles);
    const isPublic = allowedRoles.includes('Public');

    let hasAccess = isPublic;
    if (!hasAccess && context?.user) {
      if (context.user.role === 'Admin' || context.user.role === 'Super Admin') {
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
    if (!hasAccess) return { messages: [], hasAccess: false, pageId: page.id };

    const { records } = await zite.pageChatMessages.findAll({
      filters: { pageId: page.id },
      limit: input.limit ?? 200,
    });

    const messages = records
      .sort((a, b) => new Date(a.sentAt ?? '').getTime() - new Date(b.sentAt ?? '').getTime())
      .map(toMessage)
      .filter(m => m.content);

    return { messages, hasAccess: true, pageId: page.id };
  },
});
