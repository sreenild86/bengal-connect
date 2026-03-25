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
      whatsAppMember: z.boolean().optional(),
    })),
  }),
  execute: async ({ context }) => {
    if (context.user.role !== 'Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    const result = await Members.findAll({ limit: 500 });
    return {
      members: result.records.map(m => ({
        id: m.id,
        fullName: m.fullName,
        email: m.email,
        phone: m.phone,
        dateOfBirth: m.dateOfBirth,
        hometown: m.hometown,
        neighborhoodInBengaluru: m.neighborhoodInBengaluru,
        profession: m.profession,
        aboutMe: m.aboutMe,
        interests: m.interests as string[] | undefined,
        status: m.status,
        registeredAt: m.registeredAt,
        whatsAppMember: m.whatsAppMember ?? false,
      })),
    };
  },
});
