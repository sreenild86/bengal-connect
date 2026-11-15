import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { paginateAll } from '../lib/dbHelpers';

// Keywords that indicate a medical / healthcare background
const MEDICAL_KEYWORDS = [
  'doctor', 'dr.', 'physician', 'surgeon', 'medic', 'mbbs', 'md ', 'nurse', 'nursing',
  'dentist', 'dental', 'bds', 'pharma', 'chemist', 'physio', 'therap', 'psychiatr',
  'psycholog', 'paediatric', 'pediatric', 'cardio', 'ortho', 'gynae', 'gyneco', 'neuro',
  'dermat', 'radiolog', 'patholog', 'anaesth', 'anesth', 'oncolog', 'ophthalm', 'ent ',
  'health', 'hospital', 'clinic', 'healthcare', 'lab tech', 'paramedic', 'ayurved',
  'homeopath', 'veterin', 'optometr', 'dietitian', 'nutrition', 'biomedical',
];

const isMedical = (p: string) => {
  const s = ` ${p.toLowerCase()} `;
  return MEDICAL_KEYWORDS.some(k => s.includes(k));
};

export default createEndpoint({
  authenticated: true,
  description: 'Lists approved members with a medical or healthcare background (members only)',
  inputSchema: z.object({}),
  outputSchema: z.object({
    members: z.array(z.object({
      id: z.string(),
      fullName: z.string(),
      profession: z.string(),
      location: z.string(),
      profilePhotoUrl: z.string(),
    })),
  }),
  execute: async ({ context }) => {
    await enrichCurrentUser(context);
    const role = context.user.role ?? '';
    const isAdmin = role === 'Admin' || role === 'Super Admin';
    const { records: me } = isAdmin ? { records: [] } : await zite.members.findAll({
      filters: { status: 'Approved', email: context.user.email },
      limit: 1,
      fields: ['email'],
    });
    if (!isAdmin && me.length === 0) {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Members only' });
    }

    const records = await paginateAll(({ offset, limit }) =>
      zite.members.findAll({
        filters: { status: 'Approved' },
        limit, offset,
        fields: ['fullName', 'nickname', 'profession', 'neighborhoodInBengaluru', 'hometown', 'profilePhoto', 'profileHidden'],
      }),
    );

    const members = records
      .filter(m => !m.profileHidden && m.profession && isMedical(m.profession))
      .map(m => ({
        id: m.id,
        fullName: m.fullName ?? '—',
        profession: m.profession ?? '',
        location: [m.neighborhoodInBengaluru, m.hometown].filter(Boolean).join(', '),
        profilePhotoUrl: m.profilePhoto?.[0]?.url ?? '',
      }))
      .sort((a, b) => a.fullName.localeCompare(b.fullName));

    return { members };
  },
});
