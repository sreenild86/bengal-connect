import { z } from 'zod';
import { createEndpoint, Members, SiteSettings } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Get today\'s birthday celebrants and birthday animation settings',
  inputSchema: z.object({}),
  outputSchema: z.object({
    celebrants: z.array(z.string()),
    enabled: z.boolean(),
    style: z.string(),
    colorScheme: z.string(),
  }),
  execute: async () => {
    // Load settings
    const { records: settingRecords } = await SiteSettings.findAll({});
    const settings: Record<string, string> = {};
    for (const r of settingRecords) {
      if (r.settingKey) settings[r.settingKey] = r.settingValue ?? '';
    }

    const enabled = settings['birthday_enabled'] === 'true';
    const style = settings['birthday_style'] || 'confetti';
    const colorScheme = settings['birthday_color_scheme'] || 'festive';

    if (!enabled) return { celebrants: [], enabled, style, colorScheme };

    // Find today's birthdays among approved members
    const { records: members } = await Members.findAll({
      filters: { status: 'Approved' },
      limit: 2000,
    });

    const now = new Date();
    const todayMonth = now.getUTCMonth() + 1;
    const todayDay = now.getUTCDate();

    const celebrants: string[] = [];
    for (const m of members) {
      if (!m.dateOfBirth) continue;
      try {
        const d = new Date(m.dateOfBirth);
        if (d.getUTCMonth() + 1 === todayMonth && d.getUTCDate() === todayDay) {
          // Use first name only for privacy
          const firstName = m.fullName?.split(' ')[0] ?? 'Member';
          celebrants.push(firstName);
        }
      } catch {
        // ignore malformed dates
      }
    }

    return { celebrants, enabled, style, colorScheme };
  },
});
