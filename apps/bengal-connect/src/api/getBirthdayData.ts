import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';
import { paginateAll } from '../lib/dbHelpers';

export default createEndpoint({
  description: 'Get today\'s birthday celebrants and birthday animation settings',
  authenticated: true,
  inputSchema: z.object({
    todayDate: z.string().optional(),
  }),
  outputSchema: z.object({
    celebrants: z.array(z.string()),
    enabled: z.boolean(),
    style: z.string(),
    colorScheme: z.string(),
  }),
  execute: async ({ input }) => {
    const { records: settingRecords } = await zite.siteSettings.findAll({});
    const settings: Record<string, string> = {};
    for (const r of settingRecords) {
      if (r.settingKey) settings[r.settingKey] = r.settingValue ?? '';
    }

    const enabled = settings['birthday_enabled'] !== 'false';
    const style = settings['birthday_style'] || 'confetti';
    const colorScheme = settings['birthday_color_scheme'] || 'festive';

    let todayMM: string;
    let todayDD: string;

    if (input.todayDate && /^\d{2}-\d{2}$/.test(input.todayDate)) {
      [todayMM, todayDD] = input.todayDate.split('-');
    } else {
      const now = new Date();
      todayMM = String(now.getUTCMonth() + 1).padStart(2, '0');
      todayDD = String(now.getUTCDate()).padStart(2, '0');
    }

    // Paginate through ALL approved members (handles >2000)
    const members = await paginateAll(({ offset, limit }) =>
      zite.members.findAll({
        filters: { status: 'Approved' },
        fields: ['fullName', 'dateOfBirth'],
        limit,
        offset,
      })
    );

    const celebrants: string[] = [];
    for (const m of members) {
      if (!m.dateOfBirth) continue;
      try {
        const parts = m.dateOfBirth.split('-');
        const dobMM = parts[1];
        const dobDD = parts[2]?.slice(0, 2);
        if (dobMM === todayMM && dobDD === todayDD) {
          celebrants.push(m.fullName?.trim() || 'Member');
        }
      } catch {}
    }

    return { celebrants, enabled, style, colorScheme };
  },
});
