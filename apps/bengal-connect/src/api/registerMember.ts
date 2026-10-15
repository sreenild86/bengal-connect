import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

function generateNickname(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'Member' + Math.floor(Math.random() * 9000 + 1000);
  const first = parts[0];
  const lastInitial = parts.length > 1 ? parts[parts.length - 1][0].toUpperCase() : '';
  const suffix = Math.floor(Math.random() * 90 + 10);
  return lastInitial ? `${first}${lastInitial}${suffix}` : `${first}${suffix}`;
}

export default createEndpoint({
  description: 'Submit a new member registration — saves as Verifying status pending email verification',
  authenticated: false,
  inputSchema: z.object({
    fullName: z.string().min(1).max(150),
    email: z.string().email().max(254),
    phone: z.string().max(30).optional(),
    dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    hometown: z.string().max(200).optional(),
    neighborhoodInBengaluru: z.string().max(200).optional(),
    profession: z.string().max(200).optional(),
    aboutMe: z.string().max(3000).optional(),
    interests: z.array(z.string().max(100)).max(30).optional(),
    nickname: z.string().max(50).optional(),
    customFields: z.record(z.string().max(5000)).optional(),
    gender: z.enum(['Male', 'Female', 'Non-binary / Third gender', 'Prefer not to say']).optional(),
    // Community membership fields
    inBbbWhatsApp: z.enum(['Yes', 'No']).optional(),
    joinedAs: z.string().max(100).optional(),
  }),
  outputSchema: z.object({ success: z.boolean(), id: z.string() }),
  execute: async ({ input }) => {
    // ── Mandatory field enforcement (backend hard gate) ───────────────────
    if (!input.fullName?.trim()) {
      throw new ZiteError({ code: 'BAD_REQUEST', message: 'Full name is required to complete registration.' });
    }
    if (!input.email?.trim()) {
      throw new ZiteError({ code: 'BAD_REQUEST', message: 'Email is required to complete registration.' });
    }
    if (!input.phone?.trim()) {
      throw new ZiteError({ code: 'BAD_REQUEST', message: 'Phone number is required to complete registration.' });
    }
    if (!input.hometown?.trim()) {
      throw new ZiteError({ code: 'BAD_REQUEST', message: 'Hometown (in Bengal) is required to complete registration.' });
    }

    // ── Determine final "Joined As" value ─────────────────────────────────
    // If user is already in BBB WhatsApp → they are Member 1.0
    // Otherwise → use whatever was selected (should be Member 2.0 for new registrations)
    const finalJoinedAs = input.inBbbWhatsApp === 'Yes'
      ? 'Bongo Buddies Member 1.0'
      : (input.joinedAs ?? '');

    // ── Build full custom fields (merge user custom fields + community fields) ──
    const allCustomFields: Record<string, string> = { ...(input.customFields ?? {}) };
    if (input.inBbbWhatsApp) allCustomFields['inBbbWhatsApp'] = input.inBbbWhatsApp;
    if (finalJoinedAs) allCustomFields['joinedAs'] = finalJoinedAs;

    // ── Check if email is associated with a rejected application ──────────
    const existingByEmail = await zite.members.findOne({ filters: { email: input.email } });

    if (existingByEmail?.status === 'Rejected') {
      throw new ZiteError({
        code: 'FORBIDDEN',
        message: 'This email address has been permanently banned. Please contact the admin for more information.',
      });
    }

    // ── Check if phone number is associated with a rejected application ───
    const existingByPhone = await zite.members.findOne({ filters: { phone: input.phone } });

    if (existingByPhone?.status === 'Rejected') {
      throw new ZiteError({
        code: 'FORBIDDEN',
        message: 'This phone number has been permanently banned. Please contact the admin for more information.',
      });
    }

    // ── Block duplicate active/approved/pending records ───────────────────
    if (existingByEmail && existingByEmail.status !== 'Verifying') {
      throw new ZiteError({ code: 'CONFLICT', message: 'A registration with this email already exists.' });
    }

    if (existingByPhone && existingByPhone.status !== 'Verifying' && existingByPhone.email !== input.email) {
      throw new ZiteError({ code: 'CONFLICT', message: 'A registration with this phone number already exists.' });
    }

    const finalNickname = input.nickname?.trim() || generateNickname(input.fullName);

    const GENDERS = ['Male', 'Female', 'Non-binary / Third gender', 'Prefer not to say'];
    const formGender = String((allCustomFields as Record<string, unknown>)['gender'] ?? '');
    const finalGender = (GENDERS.includes(formGender) ? formGender : null) ?? input.gender ?? null;

    const customResponses = Object.keys(allCustomFields).length > 0
      ? JSON.stringify(allCustomFields)
      : undefined;

    // If there's a stale "Verifying" record for this email, update it; otherwise create fresh
    if (existingByEmail && existingByEmail.status === 'Verifying') {
      await zite.members.update({
        id: existingByEmail.id,
        record: {
          fullName: input.fullName,
          phone: input.phone,
          dateOfBirth: input.dateOfBirth,
          hometown: input.hometown,
          neighborhoodInBengaluru: input.neighborhoodInBengaluru,
          profession: input.profession,
          aboutMe: input.aboutMe,
          interests: input.interests,
          nickname: finalNickname,
          gender: finalGender,
          customResponses,
          registeredAt: new Date().toISOString(),
        },
      });
      return { success: true, id: existingByEmail.id };
    }

    const record = await zite.members.create({
      record: {
        fullName: input.fullName,
        email: input.email,
        phone: input.phone,
        dateOfBirth: input.dateOfBirth,
        hometown: input.hometown,
        neighborhoodInBengaluru: input.neighborhoodInBengaluru,
        profession: input.profession,
        aboutMe: input.aboutMe,
        interests: input.interests,
        nickname: finalNickname,
        gender: finalGender,
        customResponses,
        status: 'Verifying',
        registeredAt: new Date().toISOString(),
      },
    });
    return { success: true, id: record.id };
  },
});
