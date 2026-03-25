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

    // Default to enabled unless explicitly disabled by admin
    const enabled = settings['birthday_enabled'] !== 'false';
    const style = settings['birthday_style'] || 'confetti';
    const colorScheme = settings['birthday_color_scheme'] || 'festive';

    // Get all members with a dateOfBirth (any non-rejected status)
    const { records: members } = await Members.findAll({
      filters: { status: { not: 'Rejected' } },
      limit: 2000,
    });

    // Use local date strings to avoid UTC timezone issues
    const now = new Date();
    // Current month and day as zero-padded strings, e.g. "04" and "16"
    const todayMM = String(now.getMonth() + 1).padStart(2, '0');
    const todayDD = String(now.getDate()).padStart(2, '0');

    const celebrants: string[] = [];
    for (const m of members) {
      if (!m.dateOfBirth) continue;
      try {
        // dateOfBirth is stored as "YYYY-MM-DD" — extract parts directly
        const parts = m.dateOfBirth.split('-');
        const dobMM = parts[1]; // "MM"
        const dobDD = parts[2]?.slice(0, 2); // "DD" (guard against time component)
        if (dobMM === todayMM && dobDD === todayDD) {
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
