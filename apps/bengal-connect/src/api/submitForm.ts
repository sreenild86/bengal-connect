import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { countOwnerSubmissions, ownerSpotLimit, teamNameFromAnswers } from '../lib/teamOwners';

export default createEndpoint({
  description: 'Submit a standalone form response',
  inputSchema: z.object({
    formId: z.string(),
    responses: z.record(z.string()),
    submitterEmail: z.string().email().optional(),
    tournamentId: z.string().optional(),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input, context }) => {
    await enrichCurrentUser(context);
    const form = await zite.forms.findOne({ id: input.formId });
    if (!form) throw new ZiteError({ code: 'NOT_FOUND', message: 'Form not found', userFacingMessage: 'Form not found' });
    if (form.visibility === 'Draft') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'This form is not accepting submissions', userFacingMessage: 'This form is not accepting submissions' });
    }

    if (form.visibility === 'Members Only' && !context.user) {
      throw new ZiteError({ code: 'UNAUTHORIZED', message: 'Please sign in to submit this form', userFacingMessage: 'Please sign in to submit this form' });
    }
    const isOwner = form.formType === 'Team Owner Registration';
    const tid = isOwner ? input.tournamentId : undefined;
    if (isOwner) {
      if (!context.user && form.visibility !== 'Public') throw new ZiteError({ code: 'UNAUTHORIZED', message: 'Please sign in to register as a team owner.', userFacingMessage: 'Please sign in to register as a team owner.' });
      let mine: { tournamentId?: string | null }[] = [];
      if (context.user) {
        const [a, b] = await Promise.all([
          zite.formSubmissions.findAll({ filters: { formId: form.id, submittedByUserId: context.user.id }, limit: 200, fields: ['tournamentId'] }),
          zite.formSubmissions.findAll({ filters: { formId: form.id, submittedByEmail: context.user.email }, limit: 200, fields: ['tournamentId'] }),
        ]);
        mine = [...a.records, ...b.records];
      } else {
        // Guests: de-duplicate by phone number within this form
        const digits = (s?: string | null) => (s ?? '').replace(/\D/g, '').slice(-10);
        const phone = digits(input.responses.phone);
        if (phone.length < 10) throw new ZiteError({ code: 'BAD_REQUEST', message: 'Please enter a valid phone number.', userFacingMessage: 'Please enter a valid phone number.' });
        const { records } = await zite.formSubmissions.findAll({ filters: { formId: form.id }, limit: 2000, fields: ['tournamentId', 'responses', 'status'] });
        mine = records.filter(r => {
          if (r.status === 'Rejected') return false;
          try { return digits(JSON.parse(r.responses || '{}').phone) === phone; } catch { return false; }
        });
      }
      if (mine.some(r => !tid || !r.tournamentId || r.tournamentId === tid)) {
        throw new ZiteError({ code: 'CONFLICT', message: 'You have already registered as a team owner for this tournament.', userFacingMessage: 'You have already registered as a team owner for this tournament.' });
      }
      const wanted = (await teamNameFromAnswers(form.id, JSON.stringify(input.responses ?? {}))).trim().toLowerCase();
      if (wanted && tid) {
        const [{ records: teams }, { records: others }] = await Promise.all([
          zite.tournamentTeams.findAll({ filters: { tournament: tid }, limit: 200, fields: ['teamName'] }),
          zite.formSubmissions.findAll({ filters: { formId: form.id }, limit: 2000, fields: ['tournamentId', 'ownedTeam', 'responses', 'status'] }),
        ]);
        const names = new Set(teams.map(t => (t.teamName ?? '').trim().toLowerCase()));
        for (const o of others) {
          if (o.status === 'Rejected' || (o.tournamentId && o.tournamentId !== tid)) continue;
          names.add((o.ownedTeam || await teamNameFromAnswers(form.id, o.responses)).trim().toLowerCase());
        }
        if (names.has(wanted)) {
          const msg = 'This team name is already taken in this tournament. Please choose a different name.';
          throw new ZiteError({ code: 'CONFLICT', message: msg, userFacingMessage: msg });
        }
      }
    }
    const limit = isOwner ? await ownerSpotLimit(form.maxSubmissions, tid) : (form.maxSubmissions ?? 0);
    if (limit) {
      const count = await countOwnerSubmissions(form.id, tid);
      if (count >= limit) {
        throw new ZiteError({ code: 'CONFLICT', message: `All ${limit} spots have been filled.`, userFacingMessage: `All ${limit} spots have been filled.` });
      }
    }

    const email = context.user?.email || input.submitterEmail || '';

    // If form is linked to an event, route as event registration
    const linkedEventId = Array.isArray(form.linkedEvent) ? form.linkedEvent[0] : (form.linkedEvent ?? '');
    if (linkedEventId && form.formType === 'Event Registration') {
      // Look up member info
      const member = email ? await zite.members.findOne({ filters: { email, status: 'Approved' } }) : undefined;
      const fullName = member?.fullName ?? input.responses.fullName ?? email;
      const phone = member?.phone ?? input.responses.phone ?? '';
      const entryPassId = 'EP-' + Math.random().toString(36).substring(2, 8).toUpperCase();

      await zite.eventRegistrations.create({
        record: {
          fullName,
          email,
          phone,
          event: linkedEventId,
          registeredAt: new Date().toISOString(),
          status: 'Pending',
          customResponses: JSON.stringify(input.responses),
          numberOfPeople: 1,
          entryPassId,
          registrationType: member ? 'Member' : 'Guest',
        },
      });

      return { success: true };
    }

    // Name & phone come from the signed-in member's profile; guests type them in
    const responses = { ...input.responses };
    if (form.formType === 'Team Owner Registration') {
      const m = context.user?.email ? await zite.members.findOne({ filters: { email: context.user.email } }) : undefined;
      const name = m?.fullName || [context.user?.firstName, context.user?.lastName].filter(Boolean).join(' ') || responses.fullName || '';
      const phone = m?.phone || responses.phone || '';
      if (!name.trim() || !phone.trim()) throw new ZiteError({ code: 'BAD_REQUEST', message: 'Name and phone number are required.', userFacingMessage: 'Name and phone number are required.' });
      responses.fullName = name;
      responses.phone = phone;
    }

    await zite.formSubmissions.create({
      record: {
        formName: form.formName ?? '',
        formId: input.formId,
        responses: JSON.stringify(responses),
        submittedByEmail: email,
        submittedByUserId: context.user?.id,
        submittedAt: new Date().toISOString(),
        status: 'New',
        tournamentId: tid ?? null,
      },
    });

    return { success: true };
  },
});
