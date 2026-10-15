import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  description: 'Create or update the current user\'s member profile',
  authenticated: true,
  inputSchema: z.object({
    fullName: z.string().min(1).max(150),
    phone: z.string().max(30).optional(),
    dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    hometown: z.string().max(200).optional(),
    neighborhoodInBengaluru: z.string().max(200).optional(),
    profession: z.string().max(200).optional(),
    aboutMe: z.string().max(3000).optional(),
    interests: z.array(z.string().max(100)).max(30).optional(),
    nickname: z.string().min(1).max(50).optional(),
    profileHidden: z.boolean().optional(),
    profilePhotoUrl: z.string().regex(/^https:\/\//).max(2000).refine(
      url => new Set(['jpg', 'jpeg', 'png', 'gif', 'webp', 'heic', 'heif', 'avif']).has((url.split('?')[0].split('.').pop() ?? '').toLowerCase()),
      { message: 'Profile photo must be an image file: jpg, jpeg, png, gif, webp, heic, heif, avif' }
    ).optional(),
    gender: z.enum(['Male', 'Female', 'Non-binary / Third gender', 'Prefer not to say']).optional(),
    customFields: z.record(z.string().max(5000)).optional(),
  }),
  outputSchema: z.object({ success: z.boolean(), isProfileComplete: z.boolean() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    const { email } = context.user;
    const existing = await zite.members.findOne({ filters: { email } });

    // Fields set at registration time that can never be overwritten via profile save
    const IMMUTABLE_CUSTOM_KEYS = ['joinedAs', 'inBbbWhatsApp', 'gender', 'genderChangeUsed'];

    // Merge new custom fields with any existing ones so we don't lose data
    let mergedCustomResponses: string | undefined;
    if (input.customFields && Object.keys(input.customFields).length > 0) {
      let existing_custom: Record<string, string> = {};
      if (existing?.customResponses) {
        try { existing_custom = JSON.parse(existing.customResponses); } catch {}
      }
      // Strip immutable keys from incoming customFields to prevent accidental overwrite
      const filteredInput = Object.fromEntries(
        Object.entries(input.customFields).filter(([k]) => !IMMUTABLE_CUSTOM_KEYS.includes(k))
      );
      mergedCustomResponses = JSON.stringify({ ...existing_custom, ...filteredInput });
    } else if (existing?.customResponses) {
      mergedCustomResponses = existing.customResponses;
    }

    const record: Record<string, unknown> = {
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

    if (input.nickname !== undefined) record.nickname = input.nickname;
    if (input.profileHidden !== undefined) record.profileHidden = input.profileHidden;

    // Gender: free to set when blank; "Prefer not to say" may be changed once; otherwise admin-only
    if (input.gender && input.gender !== existing?.gender) {
      let custom: Record<string, string> = {};
      try { custom = mergedCustomResponses ? JSON.parse(mergedCustomResponses) : {}; } catch {}
      const current = existing?.gender;
      const canChange = !current || (current === 'Prefer not to say' && custom['genderChangeUsed'] !== 'true');
      if (canChange) {
        record.gender = input.gender;
        custom['gender'] = input.gender; // keep registration answer in sync (used by Match Lab)
        if (current) custom['genderChangeUsed'] = 'true';
        record.customResponses = JSON.stringify(custom);
      }
    }

    if (existing) {
      await zite.members.update({ id: existing.id, record });
    } else {
      await zite.members.create({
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
