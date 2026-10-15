import { zite } from 'zitejs/db';
import { ZiteError } from 'zitejs/backend';
import type { MatchLabMatchesRecordType, MatchLabProfilesRecordType } from 'zitejs/db';

import { GENDERS as MATCH_GENDERS } from './matchLabOptions';

export const lc = (s?: string | null) => (s ?? '').trim().toLowerCase();

export function ageFromDob(dob?: string | null): number | null {
  if (!dob) return null;
  const d = new Date(dob.split('T')[0]);
  if (isNaN(d.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age--;
  return age;
}

/** Loads the member and checks they opted into match-making and are approved. */
export async function getEligibility(email: string) {
  const member = await zite.members.findOne({ filters: { email } });
  let custom: Record<string, string> = {};
  try { custom = member?.customResponses ? JSON.parse(member.customResponses) : {}; } catch { /* ignore */ }
  const optedIn = lc(custom['wantToParticipateInMatchmakingFun']) === 'yes';
  const approved = member?.status === 'Approved';
  const gender = member?.gender || custom['gender'] || '';
  const genderOk = MATCH_GENDERS.map(lc).includes(lc(gender));
  return {
    member,
    eligible: !!member && optedIn && approved && genderOk,
    reason: !member ? 'not-member' : !approved ? 'not-approved' : !optedIn ? 'not-opted-in' : !genderOk ? 'gender' : null,
    gender,
    age: ageFromDob(member?.dateOfBirth),
  };
}

export async function requireEligible(email: string) {
  const e = await getEligibility(email);
  if (!e.eligible) throw new ZiteError({ code: 'FORBIDDEN', message: 'Match Lab is only for approved members who opted into match-making.' });
  return e;
}

export function isAdminRole(role: unknown) {
  return role === 'Admin' || role === 'Super Admin';
}

export function side(m: MatchLabMatchesRecordType, email: string): 'A' | 'B' | null {
  if (lc(m.memberAEmail) === lc(email)) return 'A';
  if (lc(m.memberBEmail) === lc(email)) return 'B';
  return null;
}

export function journeyWeek(activatedAt?: string | null) {
  if (!activatedAt) return 1;
  const days = (Date.now() - new Date(activatedAt).getTime()) / 86400000;
  return Math.min(3, Math.floor(days / 7) + 1);
}

export function publicProfile(p: MatchLabProfilesRecordType | undefined, age: number | null, revealPrivate: boolean) {
  return {
    displayName: p?.displayName ?? 'Member',
    age,
    gender: p?.gender ?? '',
    profession: p?.profession ?? '',
    location: p?.location ?? '',
    hobbies: p?.hobbies ?? [],
    lifestyle: p?.lifestyle ?? [],
    personality: p?.personality ?? [],
    aboutMe: p?.aboutMe ?? '',
    partnerExpectations: p?.partnerExpectations ?? '',
    photoUrl: p?.photoUrl && (p.showPhotoBeforeMatch || revealPrivate) ? p.photoUrl : '',
    socialLink: revealPrivate && p?.shareSocialAfterMatch ? p?.socialLink ?? '' : '',
  };
}
