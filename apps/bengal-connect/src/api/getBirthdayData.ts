import { z } from 'zod';
import { createEndpoint, Members, SiteSettings } from 'zite-integrations-backend-sdk';

export default createEndpoint({
  description: 'Get today\'s birthday celebrants and birthday animation settings',
  authenticated: true,
  inputSchema: z.object({
    // Frontend passes its local date as "MM-DD" to avoid UTC timezone mismatch
    todayDate: z.string().optional(),
  }),
  outputSchema: z.object({
    celebrants: z.array(z.string()),
    enabled: z.boolean(),
    style: z.string(),
    colorScheme: z.string(),
  }),
  execute: async ({ input }) => {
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

    // Use the date passed from the frontend (local date) to avoid UTC timezone issues.
    // Format expected: "MM-DD" e.g. "04-16"
    let todayMM: string;
    let todayDD: string;

    if (input.todayDate && /^\d{2}-\d{2}$/.test(input.todayDate)) {
      [todayMM, todayDD] = input.todayDate.split('-');
    } else {
      // Fallback to UTC if not provided
      const now = new Date();
      todayMM = String(now.getUTCMonth() + 1).padStart(2, '0');
      todayDD = String(now.getUTCDate()).padStart(2, '0');
    }

    // Only show birthdays for Approved members
    const { records: members } = await Members.findAll({
      filters: { status: 'Approved' },
      limit: 2000,
    });

    const celebrants: string[] = [];
    for (const m of members) {
      if (!m.dateOfBirth) continue;
      try {
        // dateOfBirth is stored as "YYYY-MM-DD" — extract month and day directly
        const parts = m.dateOfBirth.split('-');
        const dobMM = parts[1];
        const dobDD = parts[2]?.slice(0, 2);
        if (dobMM === todayMM && dobDD === todayDD) {
          const fullName = m.fullName?.trim() || 'Member';
          celebrants.push(fullName);
        }
      } catch {
        // ignore malformed dates
      }
    }

    return { celebrants, enabled, style, colorScheme };
  },
});
