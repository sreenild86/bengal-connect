import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';
import { getEligibility, side, journeyWeek, publicProfile, lc, ageFromDob } from '../lib/matchLabServer';

const partnerSchema = z.object({
  displayName: z.string(), age: z.number().nullable(), gender: z.string(), profession: z.string(), location: z.string(),
  hobbies: z.array(z.string()), lifestyle: z.array(z.string()), personality: z.array(z.string()),
  aboutMe: z.string(), partnerExpectations: z.string(), photoUrl: z.string(), socialLink: z.string(),
});

export default createEndpoint({
  description: "Loads the signed-in member's Match Lab profile, matches and journey prompts",
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    eligible: z.boolean(),
    reason: z.string().nullable(),
    defaults: z.object({ displayName: z.string(), gender: z.string(), profession: z.string(), location: z.string(), age: z.number().nullable() }),
    profile: z.object({
      displayName: z.string(), gender: z.string(), interestedIn: z.array(z.string()), ageMin: z.number().nullable(), ageMax: z.number().nullable(),
      profession: z.string(), location: z.string(), lifestyle: z.array(z.string()), hobbies: z.array(z.string()), personality: z.array(z.string()),
      aboutMe: z.string(), partnerExpectations: z.string(), photoUrl: z.string(), socialLink: z.string(),
      showPhotoBeforeMatch: z.boolean(), shareSocialAfterMatch: z.boolean(), active: z.boolean(),
    }).nullable(),
    matches: z.array(z.object({
      id: z.string(), weekLabel: z.string(), status: z.string(), sharedHighlights: z.string(),
      myDecision: z.string(), partnerDecision: z.string(), myFinal: z.string(), partnerFinal: z.string(),
      myWallConsent: z.boolean(), journeyWeek: z.number(), closingPhotoUrl: z.string(), closingNote: z.string(),
      partner: partnerSchema,
    })),
    prompts: z.array(z.object({ id: z.string(), week: z.string(), title: z.string(), prompt: z.string() })),
  }),
  execute: async ({ context }) => {
    await enrichCurrentUser(context);
    const email = context.user.email;
    const e = await getEligibility(email);
    const defaults = {
      displayName: e.member?.nickname || e.member?.fullName?.split(' ')[0] || '',
      gender: e.gender, profession: e.member?.profession ?? '', location: e.member?.neighborhoodInBengaluru ?? '', age: e.age,
    };
    if (!e.eligible) return { eligible: false, reason: e.reason, defaults, profile: null, matches: [], prompts: [] };

    const [mine, asA, asB, prompts] = await Promise.all([
      zite.matchLabProfiles.findOne({ filters: { memberEmail: email } }),
      zite.matchLabMatches.findAll({ filters: { memberAEmail: email }, limit: 200 }),
      zite.matchLabMatches.findAll({ filters: { memberBEmail: email }, limit: 200 }),
      zite.matchLabPrompts.findAll({ filters: { active: true }, limit: 100 }),
    ]);
    const visible = [...asA.records, ...asB.records].filter(m => m.status && !['Pending Review', 'Admin Rejected'].includes(m.status));
    const partnerEmails = visible.map(m => (side(m, email) === 'A' ? m.memberBEmail : m.memberAEmail) ?? '');
    const [profiles, members] = await Promise.all([
      Promise.all(partnerEmails.map(pe => zite.matchLabProfiles.findOne({ filters: { memberEmail: pe } }))),
      Promise.all(partnerEmails.map(pe => zite.members.findOne({ filters: { email: pe } }))),
    ]);

    const matches = visible.map((m, i) => {
      const s = side(m, email)!;
      const o = s === 'A' ? 'B' : 'A';
      const reveal = ['Active', 'Continuing', 'Closed'].includes(m.status ?? '');
      const myDecision = (s === 'A' ? m.memberADecision : m.memberBDecision) ?? 'Pending';
      const theirs = (o === 'A' ? m.memberADecision : m.memberBDecision) ?? 'Pending';
      return {
        id: m.id, weekLabel: m.weekLabel ?? '', status: m.status ?? '', sharedHighlights: m.sharedHighlights ?? '',
        myDecision,
        // Partner's choice stays private until both have decided
        partnerDecision: myDecision === 'Pending' ? 'Hidden' : theirs === 'Pending' ? 'Pending' : m.status === 'Declined' ? 'Declined' : theirs,
        myFinal: (s === 'A' ? m.memberAFinal : m.memberBFinal) ?? '',
        partnerFinal: (o === 'A' ? m.memberAFinal : m.memberBFinal) ?? '',
        myWallConsent: !!(s === 'A' ? m.memberAWallConsent : m.memberBWallConsent),
        journeyWeek: journeyWeek(m.activatedAt),
        closingPhotoUrl: m.closingPhotoUrl ?? '', closingNote: m.closingNote ?? '',
        partner: publicProfile(profiles[i] ?? undefined, ageFromDob(members[i]?.dateOfBirth), reveal),
      };
    }).sort((a, b) => b.id.localeCompare(a.id));

    return {
      eligible: true, reason: null, defaults,
      profile: mine ? {
        displayName: mine.displayName ?? '', gender: mine.gender ?? '', interestedIn: mine.interestedIn ?? [],
        ageMin: mine.ageMin ?? null, ageMax: mine.ageMax ?? null, profession: mine.profession ?? '', location: mine.location ?? '',
        lifestyle: mine.lifestyle ?? [], hobbies: mine.hobbies ?? [], personality: mine.personality ?? [],
        aboutMe: mine.aboutMe ?? '', partnerExpectations: mine.partnerExpectations ?? '', photoUrl: mine.photoUrl ?? '',
        socialLink: mine.socialLink ?? '', showPhotoBeforeMatch: !!mine.showPhotoBeforeMatch,
        shareSocialAfterMatch: !!mine.shareSocialAfterMatch, active: !!mine.active,
      } : null,
      matches: matches.filter(m => lc(m.status) !== ''),
      prompts: prompts.records.map(p => ({ id: p.id, week: p.week ?? '', title: p.title ?? '', prompt: p.prompt ?? '' })),
    };
  },
});
