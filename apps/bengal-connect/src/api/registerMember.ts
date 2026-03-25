import { z } from 'zod';
import { createEndpoint, Members, ZiteError } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Submit a new member registration — saves as Verifying status pending email verification',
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
    customFields: z.record(z.string().max(5000)).optional(),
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

    // ── Check if email is associated with a rejected application ──────────
    const existingByEmail = await Members.findOne({ filters: { email: input.email } });

    if (existingByEmail?.status === 'Rejected') {
      throw new ZiteError({
        code: 'FORBIDDEN',
        message: 'This email address has been permanently banned. Please contact the admin for more information.',
      });
    }

    // ── Check if phone number is associated with a rejected application ───
    const existingByPhone = await Members.findOne({ filters: { phone: input.phone } });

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

    const customResponses = input.customFields && Object.keys(input.customFields).length > 0
      ? JSON.stringify(input.customFields)
      : undefined;

    // If there's a stale "Verifying" record for this email, update it; otherwise create fresh
    if (existingByEmail && existingByEmail.status === 'Verifying') {
      await Members.update({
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
          customResponses,
          registeredAt: new Date().toISOString(),
        },
      });
      return { success: true, id: existingByEmail.id };
    }

    const record = await Members.create({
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
        customResponses,
        status: 'Verifying',   // Awaiting email verification
        registeredAt: new Date().toISOString(),
      },
    });
    return { success: true, id: record.id };
  },
});
