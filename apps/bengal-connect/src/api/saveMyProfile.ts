import { z } from 'zod';
import { createEndpoint, Members } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Create or update the current user\'s member profile',
  authenticated: true,
  inputSchema: z.object({
    fullName: z.string(),
    phone: z.string().optional(),
    dateOfBirth: z.string().optional(),
    hometown: z.string().optional(),
    neighborhoodInBengaluru: z.string().optional(),
    profession: z.string().optional(),
    aboutMe: z.string().optional(),
    interests: z.array(z.string()).optional(),
    profilePhotoUrl: z.string().optional(),
    customFields: z.record(z.string()).optional(),
  }),
  outputSchema: z.object({ success: z.boolean(), isProfileComplete: z.boolean() }),
  execute: async ({ input, context }) => {
    const { email } = context.user;
    const existing = await Members.findOne({ filters: { email } });

    // Merge new custom fields with any existing ones so we don't lose data
    let mergedCustomResponses: string | undefined;
    if (input.customFields && Object.keys(input.customFields).length > 0) {
      let existing_custom: Record<string, string> = {};
      if (existing?.customResponses) {
        try { existing_custom = JSON.parse(existing.customResponses); } catch {}
      }
      mergedCustomResponses = JSON.stringify({ ...existing_custom, ...input.customFields });
    } else if (existing?.customResponses) {
      mergedCustomResponses = existing.customResponses;
    }

    const record = {
      fullName: input.fullName,
      phone: input.phone,
      dateOfBirth: input.dateOfBirth,
      hometown: input.hometown,
      neighborhoodInBengaluru: input.neighborhoodInBengaluru,
      profession: input.profession,
      aboutMe: input.aboutMe,
      interests: input.interests,
      profilePhoto: input.profilePhotoUrl ? [{ url: input.profilePhotoUrl }] : undefined,
      customResponses: mergedCustomResponses,
    };

    if (existing) {
      await Members.update({ id: existing.id, record });
    } else {
      await Members.create({
        record: {
          ...record,
          email,
          status: 'Pending',
          registeredAt: new Date().toISOString(),
        },
      });
    }

    const isProfileComplete = !!(input.fullName && input.phone && input.hometown);
    return { success: true, isProfileComplete };
  },
});
