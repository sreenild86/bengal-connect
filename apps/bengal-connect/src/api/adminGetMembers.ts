import { z } from 'zod';
import { createEndpoint, Members, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Get all member registrations (admin only)',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    members: z.array(z.object({
      id: z.string(),
      fullName: z.string().optional(),
      email: z.string().optional(),
      phone: z.string().optional(),
      dateOfBirth: z.string().optional(),
      hometown: z.string().optional(),
      neighborhoodInBengaluru: z.string().optional(),
      profession: z.string().optional(),
      aboutMe: z.string().optional(),
      interests: z.array(z.string()).optional(),
      status: z.string().optional(),
      registeredAt: z.string().optional(),
      reminderSentAt: z.string().optional(),
      whatsAppMember: z.boolean().optional(),
      customRole: z.string().optional(),
      joinedAs: z.string().optional(),
    })),
  }),
  execute: async ({ context }) => {
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    // Super Admins always see unmasked data; Admins/Volunteers with PDA role also see it
    const isSuperAdmin = context.user.role === 'Super Admin';
    let isTrusted = isSuperAdmin;
    if (!isTrusted) {
      const member = await Members.findOne({ filters: { email: context.user.email }, fields: ['customRole'] });
      const roles = (member?.customRole ?? '').split(',').map(r => r.trim().toLowerCase());
      isTrusted = roles.includes('pda');
    }

    // Paginate through all records (max 2000 per request)
    const allRecords: import('zite-integrations-backend-sdk').MembersRecordType[] = [];
    let offset = 0;
    let hasMore = true;

    while (hasMore) {
      const result = await Members.findAll({ limit: 2000, offset });
      allRecords.push(...result.records);
      hasMore = result.hasMore;
      offset += result.records.length;
    }

    return {
      members: allRecords.map(m => {
        // Parse joinedAs from customResponses JSON
        let joinedAs: string | undefined;
        if (m.customResponses) {
          try {
            const parsed = JSON.parse(m.customResponses);
            joinedAs = parsed['joinedAs'] ?? undefined;
          } catch {}
        }
        return {
          id: m.id,
          fullName: m.fullName,
          email: isTrusted ? m.email : (m.email ? m.email.replace(/(.{2}).*(@.*)/, '$1•••$2') : undefined),
          phone: isTrusted ? m.phone : (m.phone ? m.phone.replace(/.(?=.{4})/g, '•') : undefined),
          dateOfBirth: m.dateOfBirth,
          hometown: m.hometown,
          neighborhoodInBengaluru: m.neighborhoodInBengaluru,
          profession: m.profession,
          aboutMe: m.aboutMe,
          interests: m.interests as string[] | undefined,
          status: m.status,
          registeredAt: m.registeredAt,
          reminderSentAt: m.reminderSentAt,
          whatsAppMember: m.whatsAppMember ?? false,
          customRole: m.customRole,
          joinedAs,
        };
      }),
    };
  },
});
