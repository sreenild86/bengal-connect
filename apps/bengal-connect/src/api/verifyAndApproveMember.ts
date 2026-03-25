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

    const syncUserRole = async (memberName?: string) => {
      const nameParts = (memberName ?? `${firstName ?? ''} ${lastName ?? ''}`).trim().split(/\s+/);
      // Use || instead of ?? so empty strings ("") also fall back to the registration name
      const fName = firstName || nameParts[0] || '';
      const lName = lastName || (nameParts.slice(1).join(' ') || undefined);
      await Users.bulkCreate({
        records: [{ email, firstName: fName, lastName: lName, role: 'Member' }],
        matchOn: ['email'],
      });
    };

    const member = await Members.findOne({ filters: { email } });

    if (!member || member.status === 'Pending') {
      return {
        approved: false,
        alreadyApproved: false,
        needsRegistration: true,
        message: 'No completed registration found. Please fill in the registration form first.',
      };
    }

    if (member.status === 'Approved') {
      await syncUserRole(member.fullName);
      return { approved: true, alreadyApproved: true, message: 'Your membership is already active!' };
    }

    if (member.status === 'Rejected') {
      return { approved: false, alreadyApproved: false, message: 'Your membership application was rejected. Please contact admin.' };
    }

    if (member.status === 'Verifying') {
      // ── HARDCODED mandatory field check (always runs, regardless of DB form config) ──
      // This is the critical gate — phone and hometown are always required, even if
      // no Member Registration form exists in the database yet.
      if (!member.phone?.trim()) {
        return {
          approved: false,
          alreadyApproved: false,
          needsRegistration: true,
          missingField: 'Phone Number',
          message: '"Phone Number" is required. Please go back and complete your registration.',
        };
      }
      if (!member.hometown?.trim()) {
        return {
          approved: false,
          alreadyApproved: false,
          needsRegistration: true,
          missingField: 'Hometown',
          message: '"Hometown (in Bengal)" is required. Please go back and complete your registration.',
        };
      }

      // ── Additional validation from DB form config (if form has been seeded) ──
      const memberForm = await Forms.findOne({ filters: { formType: 'Member Registration' } });
      if (memberForm) {
        const requiredRes = await FormFields.findAll({
          filters: { formId: memberForm.id, required: true, active: true },
          limit: 50,
        });

        const coreFieldMap: Record<string, string | undefined> = {
          fullName:                member.fullName,
          email:                   member.email,
          phone:                   member.phone,
          dateOfBirth:             member.dateOfBirth,
          hometown:                member.hometown,
          neighborhoodInBengaluru: member.neighborhoodInBengaluru,
          profession:              member.profession,
          aboutMe:                 member.aboutMe,
        };

        const customData: Record<string, string> = {};
        if (member.customResponses) {
          try { Object.assign(customData, JSON.parse(member.customResponses)); } catch {}
        }

        for (const field of requiredRes.records) {
          const key = field.fieldKey ?? '';
          // Skip already-enforced mandatory fields above
          if (key === 'phone' || key === 'hometown') continue;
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
