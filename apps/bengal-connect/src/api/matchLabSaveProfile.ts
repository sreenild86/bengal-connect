import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { requireEligible } from '../lib/matchLabServer';

export default createEndpoint({
  description: "Creates or updates the signed-in member's Match Lab profile",
  authenticated: true,
  inputSchema: z.object({
    displayName: z.string(), gender: z.string(), interestedIn: z.array(z.string()),
    ageMin: z.number().nullable(), ageMax: z.number().nullable(),
    profession: z.string(), location: z.string(),
    lifestyle: z.array(z.string()), hobbies: z.array(z.string()), personality: z.array(z.string()),
    aboutMe: z.string(), partnerExpectations: z.string(), photoUrl: z.string(), socialLink: z.string(),
    showPhotoBeforeMatch: z.boolean(), shareSocialAfterMatch: z.boolean(), active: z.boolean(),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    await requireEligible(context.user.email);
    if (!input.displayName.trim()) throw new ZiteError({ code: 'BAD_REQUEST', message: 'Display name is required' });
    if (!input.gender) throw new ZiteError({ code: 'BAD_REQUEST', message: 'Gender is required' });
    if (input.interestedIn.length === 0) throw new ZiteError({ code: 'BAD_REQUEST', message: 'Choose who you are interested in' });
    if (input.hobbies.length === 0) throw new ZiteError({ code: 'BAD_REQUEST', message: 'Pick at least one hobby' });
    await zite.matchLabProfiles.bulkCreate({
      records: [{ ...input, displayName: input.displayName.trim(), memberEmail: context.user.email }],
      matchOn: ['memberEmail'],
    });
    return { success: true };
  },
});
