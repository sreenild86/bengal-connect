import { z } from 'zod';
import { createEndpoint, Members, Users, Forms, FormFields } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Called after email verification — validates required fields then approves the member.',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    approved: z.boolean(),
    alreadyApproved: z.boolean(),
    message: z.string(),
    needsRegistration: z.boolean().optional(),
    missingField: z.string().optional(),
  }),
  execute: async ({ context }) => {
    const { email, firstName, lastName } = context.user;

    // Helper: sync Users table with Member role
    const syncUserRole = async (memberName?: string) => {
      const nameParts = (memberName ?? `${firstName ?? ''} ${lastName ?? ''}`).trim().split(/\s+/);
      const fName = firstName ?? nameParts[0] ?? '';
      const lName = lastName ?? (nameParts.slice(1).join(' ') || undefined);
      await Users.bulkCreate({
        records: [{ email, firstName: fName, lastName: lName, role: 'Member' }],
        matchOn: ['email'],
      });
    };

    const member = await Members.findOne({ filters: { email } });

    // ── Security gate: no registration found ─────────────────────────────
    // Never auto-approve users who haven't filled the registration form.
    if (!member || member.status === 'Pending') {
      return {
        approved: false,
        alreadyApproved: false,
        needsRegistration: true,
        message: 'No completed registration found. Please fill in the registration form first.',
      };
    }

    if (member.status === 'Approved') {
      // Already approved — ensure Users table is in sync
      await syncUserRole(member.fullName);
      return { approved: true, alreadyApproved: true, message: 'Your membership is already active!' };
    }

    if (member.status === 'Rejected') {
      return { approved: false, alreadyApproved: false, message: 'Your membership application was rejected. Please contact admin.' };
    }

    if (member.status === 'Verifying') {
      // ── Required-field validation ───────────────────────────────────────
      // Look up which fields are marked required in the Member Registration form
      // and ensure the submitted record has values for all of them.
      const memberForm = await Forms.findOne({ filters: { formType: 'Member Registration' } });
      if (memberForm) {
        const requiredRes = await FormFields.findAll({
          filters: { formId: memberForm.id, required: true, active: true },
          limit: 50,
        });

        // Map core field keys → actual values on the member record
        const coreFieldMap: Record<string, string | undefined> = {
          fullName:                 member.fullName,
          email:                    member.email,
          phone:                    member.phone,
          dateOfBirth:              member.dateOfBirth,
          hometown:                 member.hometown,
          neighborhoodInBengaluru:  member.neighborhoodInBengaluru,
          profession:               member.profession,
          aboutMe:                  member.aboutMe,
        };

        // Also parse custom responses for non-core required fields
        const customData: Record<string, string> = {};
        if (member.customResponses) {
          try { Object.assign(customData, JSON.parse(member.customResponses)); } catch {}
        }

        for (const field of requiredRes.records) {
          const key = field.fieldKey ?? '';
          const val = coreFieldMap[key] ?? customData[key];
          if (!val || !String(val).trim()) {
            return {
              approved: false,
              alreadyApproved: false,
              needsRegistration: true,
              missingField: field.fieldLabel,
              message: `"${field.fieldLabel}" is required but was not provided. Please go back and complete your registration.`,
            };
          }
        }
      }

      // All required fields present — approve
      await Promise.all([
        Members.update({ id: member.id, record: { status: 'Approved' } }),
        syncUserRole(member.fullName),
      ]);
      return { approved: true, alreadyApproved: false, message: 'Email verified! Your membership is now approved.' };
    }

    return { approved: false, alreadyApproved: false, message: 'Your registration is pending admin review.' };
  },
});
