import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { isAdminRole, getEligibility, lc } from '../lib/matchLabServer';

type P = { email: string; name: string; gender: string; interestedIn: string[]; age: number | null; ageMin: number | null; ageMax: number | null;
  location: string; hobbies: string[]; lifestyle: string[]; personality: string[] };

const shared = (a: string[], b: string[]) => a.filter(x => b.includes(x));

export default createEndpoint({
  description: "Generates this week's curated matches (up to 3 per participant) for admin review",
  authenticated: true,
  inputSchema: z.object({ weekLabel: z.string(), perPerson: z.number().min(1).max(5).optional() }),
  outputSchema: z.object({ created: z.number(), participants: z.number() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    if (!isAdminRole(context.user.role)) throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });
    const perPerson = input.perPerson ?? 3;

    const [{ records: profs }, { records: past }] = await Promise.all([
      zite.matchLabProfiles.findAll({ filters: { active: true }, limit: 2000 }),
      zite.matchLabMatches.findAll({ limit: 2000 }),
    ]);
    const elig = await Promise.all(profs.map(p => getEligibility(p.memberEmail ?? '')));
    const people: P[] = profs.map((p, i) => ({
      email: lc(p.memberEmail), name: p.displayName ?? '', gender: p.gender ?? '', interestedIn: p.interestedIn ?? [],
      age: elig[i].age, ageMin: p.ageMin ?? null, ageMax: p.ageMax ?? null, location: lc(p.location),
      hobbies: p.hobbies ?? [], lifestyle: p.lifestyle ?? [], personality: p.personality ?? [],
    })).filter((p, i) => elig[i].eligible && p.email);

    // Never re-pair people who were already matched
    const seen = new Set(past.map(m => [lc(m.memberAEmail), lc(m.memberBEmail)].sort().join('|')));

    // Feedback: each person's rejection reasons boost the weight of that dimension for them
    const weights = new Map<string, { h: number; l: number; loc: number }>();
    for (const m of past) {
      for (const [em, r] of [[m.memberAEmail, m.memberAReason], [m.memberBEmail, m.memberBReason]] as const) {
        if (!r) continue;
        const w = weights.get(lc(em)) ?? { h: 3, l: 2, loc: 2 };
        if (/interest/i.test(r)) w.h += 1;
        if (/lifestyle/i.test(r)) w.l += 1;
        if (/location/i.test(r)) w.loc += 2;
        weights.set(lc(em), w);
      }
    }
    const ageOk = (p: P, o: P) => o.age === null || ((p.ageMin === null || o.age >= p.ageMin) && (p.ageMax === null || o.age <= p.ageMax));

    const pairs: { a: P; b: P; score: number; hl: string }[] = [];
    for (let i = 0; i < people.length; i++) for (let j = i + 1; j < people.length; j++) {
      const a = people[i], b = people[j];
      if (seen.has([a.email, b.email].sort().join('|'))) continue;
      if (!a.interestedIn.includes(b.gender) || !b.interestedIn.includes(a.gender)) continue;
      if (!ageOk(a, b) || !ageOk(b, a)) continue;
      const wa = weights.get(a.email) ?? { h: 3, l: 2, loc: 2 }, wb = weights.get(b.email) ?? { h: 3, l: 2, loc: 2 };
      const h = shared(a.hobbies, b.hobbies), l = shared(a.lifestyle, b.lifestyle), pe = shared(a.personality, b.personality);
      const sameLoc = !!a.location && a.location === b.location;
      const score = h.length * (wa.h + wb.h) / 2 + l.length * (wa.l + wb.l) / 2 + pe.length + (sameLoc ? (wa.loc + wb.loc) / 2 : 0);
      if (score <= 0) continue;
      const hl = [h.length && `Hobbies: ${h.join(', ')}`, l.length && `Lifestyle: ${l.join(', ')}`, pe.length && `Personality: ${pe.join(', ')}`, sameLoc && 'Same area']
        .filter(Boolean).join(' · ');
      pairs.push({ a, b, score: Math.round(score * 10) / 10, hl });
    }
    pairs.sort((x, y) => y.score - x.score);

    const count = new Map<string, number>();
    const chosen = pairs.filter(p => {
      const ca = count.get(p.a.email) ?? 0, cb = count.get(p.b.email) ?? 0;
      if (ca >= perPerson || cb >= perPerson) return false;
      count.set(p.a.email, ca + 1); count.set(p.b.email, cb + 1);
      return true;
    });

    for (let i = 0; i < chosen.length; i += 100) {
      await zite.matchLabMatches.bulkCreate({
        records: chosen.slice(i, i + 100).map(p => ({
          weekLabel: input.weekLabel, memberAEmail: p.a.email, memberBEmail: p.b.email, score: p.score,
          sharedHighlights: p.hl, status: 'Pending Review', memberADecision: 'Pending', memberBDecision: 'Pending',
        })),
      });
    }
    return { created: chosen.length, participants: people.length };
  },
});
