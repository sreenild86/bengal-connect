import { zite } from 'zitejs/db';
import { ZiteError } from 'zitejs/backend';
import { enrichCurrentUser } from './currentUser';

/** Owner applications for a form that count toward a tournament's spots (tagged to it, or untagged legacy ones). */
export async function countOwnerSubmissions(formId: string, tournamentId?: string) {
  const { records } = await zite.formSubmissions.findAll({ filters: { formId }, limit: 2000, fields: ['tournamentId'] });
  if (!tournamentId) return records.length;
  return records.filter(r => !r.tournamentId || r.tournamentId === tournamentId).length;
}

/** Spot limit: the form's max submissions, else the tournament's max teams. 0 = unlimited. */
export async function ownerSpotLimit(formMax: number | undefined, tournamentId?: string) {
  if (formMax) return formMax;
  if (!tournamentId) return 0;
  const t = await zite.tournaments.findOne({ id: tournamentId });
  return t?.maxTeams ?? 0;
}

export async function requireOrganiser(context: any) {
  await enrichCurrentUser(context);
  const isAdmin = context.user.role === 'Admin' || context.user.role === 'Super Admin';
  if (isAdmin) return;
  const member = await zite.members.findOne({ filters: { email: context.user.email } });
  const roles = member?.customRole ? member.customRole.split(',').map((s: string) => s.trim()).filter(Boolean) : [];
  const ok = roles.some((r: string) => r.toLowerCase().includes('organiser') || r.toLowerCase().includes('organizer') || r.toUpperCase().includes('TO'));
  if (!ok) throw new ZiteError({ code: 'FORBIDDEN', message: 'Access denied.' });
}
