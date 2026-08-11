import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

const MEMBER_DIRECTORY_SLUG = 'member-directory';
const MEMBER_DIRECTORY_PAGE_ID = '__member-directory__';

function parseRoles(raw?: string): string[] {
  try { return JSON.parse(raw ?? '[]') as string[]; } catch { return []; }
}

export default createEndpoint({
  description: 'Send a chat message on a custom page (authenticated, access-controlled)',
  authenticated: true,
  inputSchema: z.object({
    slug: z.string(),
    content: z.string(),
    mentionedUserIds: z.array(z.string()).optional(),
  }),
  outputSchema: z.object({
    message: z.object({
      id: z.string(),
      content: z.string(),
      senderName: z.string(),
      senderPhotoUrl: z.string(),
      senderUserId: z.string(),
      sentAt: z.string(),
      isOwnMessage: z.boolean(), // always true — you just sent it
    }),
  }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    const trimmed = input.content.trim();
    if (!trimmed) throw new ZiteError({ code: 'BAD_REQUEST', message: 'Message cannot be empty' });
    if (trimmed.length > 2000) throw new ZiteError({ code: 'BAD_REQUEST', message: 'Message is too long (max 2000 characters)' });

    const member = await zite.members.findOne({ filters: { email: context.user.email } });

    let pageId: string;

    // Special case: Member Directory chat — open to all approved logged-in members
    if (input.slug === MEMBER_DIRECTORY_SLUG) {
      const hasAccess = (context.user.role === 'Admin' || context.user.role === 'Super Admin') || member?.status === 'Approved';
      if (!hasAccess) throw new ZiteError({ code: 'FORBIDDEN', message: 'Only approved members can chat here' });
      pageId = MEMBER_DIRECTORY_PAGE_ID;
    } else {
      const page = await zite.pageConfigs.findOne({ filters: { slug: input.slug } });
      if (!page || !page.active) throw new ZiteError({ code: 'NOT_FOUND', message: 'Page not found' });

      const allowedRoles = parseRoles(page.allowedRoles);
      const isPublic = allowedRoles.includes('Public');
      let hasAccess = isPublic;
      if (!hasAccess) {
        if (context.user.role === 'Admin' || context.user.role === 'Super Admin') {
          hasAccess = true;
        } else {
          const viewerRoles = [context.user.role ?? 'Member'];
          if (member?.customRole) {
            member.customRole.split(',').map((s: string) => s.trim()).filter(Boolean).forEach((r: string) => viewerRoles.push(r));
          }
          hasAccess = allowedRoles.length === 0 || allowedRoles.some(r => viewerRoles.includes(r));
        }
      }
      if (!hasAccess) throw new ZiteError({ code: 'FORBIDDEN', message: 'You do not have access to this page chat' });
      pageId = page.id;
    }

    const senderName = member?.fullName ?? context.user.firstName ?? context.user.email;
    const senderPhotoUrl = member?.profilePhoto?.[0]?.url ?? '';
    const sentAt = new Date().toISOString();

    const created = await zite.pageChatMessages.create({
      record: {
        messageContent: trimmed,
        pageId,
        senderEmail: context.user.email,
        senderName,
        senderPhotoUrl,
        senderUserId: context.user.id,
        sentAt,
      },
    });

    // Create mention records for tagged members (skip self-mentions)
    const mentionedIds = (input.mentionedUserIds ?? []).filter(id => id !== context.user.id);
    if (mentionedIds.length > 0) {
      const { records: mentionedMembers } = await zite.members.findAll({
        filters: { id: { in: mentionedIds } },
        limit: 50,
      });
      const messagePreview = trimmed.length > 100 ? trimmed.slice(0, 97) + '…' : trimmed;
      const mentionRecords = mentionedMembers
        .filter(m => m.email && m.id)
        .map(m => ({
          mentionedUserEmail: m.email!,
          mentionedUserId: m.id,
          senderName,
          messagePreview,
          pageSlug: input.slug,
          sentAt,
        }));
      if (mentionRecords.length > 0) {
        await zite.chatMentions.bulkCreate({ records: mentionRecords });
      }
    }

    return {
      message: {
        id: created.id,
        content: trimmed,
        senderName,
        senderPhotoUrl,
        senderUserId: context.user.id,
        sentAt,
        isOwnMessage: true,
      },
    };
  },
});
