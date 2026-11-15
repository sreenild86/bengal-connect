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

/** Team name the owner typed into their application (a question whose label/key mentions "team"). */
export async function teamNameFromAnswers(formId: string | undefined, responses: string | undefined) {
  let r: Record<string, unknown> = {};
  try { r = JSON.parse(responses || '{}'); } catch { return ''; }
  const labels = new Map<string, string>();
  if (formId) {
    const { records } = await zite.formFields.findAll({ filters: { formId }, limit: 200 });
    records.forEach(f => labels.set(f.fieldKey ?? '', f.fieldLabel ?? ''));
  }
  const entries = Object.entries(r).map(([k, v]) => ({ text: `${labels.get(k) ?? ''} ${k}`, v: String(v ?? '').trim() })).filter(e => e.v);
  const hit = entries.find(e => /team\s*_?name/i.test(e.text))
    ?? entries.find(e => /team/i.test(e.text) && !/owner|size|jersey|logo|phone|email/i.test(e.text));
  return hit?.v ?? '';
}

/** Ensure a Tournament Teams record exists for this name so organisers and players can pick it. */
export async function ensureTournamentTeam(tournamentId: string, teamName: string) {
  const { records } = await zite.tournamentTeams.findAll({ filters: { tournament: tournamentId }, limit: 200, fields: ['teamName'] });
  if (records.some(t => (t.teamName ?? '').trim().toLowerCase() === teamName.trim().toLowerCase())) return;
  await zite.tournamentTeams.create({ record: { teamName, tournament: tournamentId } });
}

/** Throws if another (non-rejected) owner in this tournament already holds this team. Deleted owners free the team. */
export async function assertTeamFree(submissionId: string, tournamentId: string | undefined, teamName: string) {
  if (!teamName || !tournamentId) return;
  const { records } = await zite.formSubmissions.findAll({ filters: { tournamentId }, limit: 2000, fields: ['ownedTeam', 'status'] });
  const taken = records.find(r => r.id !== submissionId && r.status !== 'Rejected' && (r.ownedTeam ?? '').trim().toLowerCase() === teamName.trim().toLowerCase());
  if (taken) throw new ZiteError({ code: 'CONFLICT', message: `"${teamName}" already has an owner. Remove or reassign that owner first.` });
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
