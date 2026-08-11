import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

const DEFAULT_RULES = [
  "Go through the guidelines that are mentioned in the main groups and any other sub-groups before joining.",
  "Admin decisions are final and made for the well-being of the group.",
  "Please raise any complaints/suggestions/feedback in respective complaint submission link and inform Admin instead of making any conflicts with anyone in the community",
  "Respect everyone — no bullying, hate speech, or personal attacks.",
  "No spam, random links, or self-promotion without Admin permission.",
  "Personal DMs are NOT allowed WITHOUT MUTUAL CONSENT IN THE GROUP. If someone keeps messaging you after you've said no, please inform the Admin with proof. The Admin will hear both sides fairly (gender equality applies) and take necessary action, including removal if required.",
  "No topic of discussion on ALCOHOL, no stickers or Emoji related to alcohol in main groups and sub-groups where all rules are mentioned.",
  "No topic of discussion on any political party AND DO NOT SHARE ANY STICKERS OR PICS RELATED WITH ANY POLITICAL LEADER.",
  "No business promotions or advertisements without Admin approval.",
  "Keep content appropriate and follow WhatsApp community guidelines.",
  "Stay on topic — avoid unnecessary off-topic flooding.",
  "Do not share anyone's personal information without their consent.",
  "No screenshots or forwarding group chats outside without permission.",
  "Please avoid unnecessary drama or conflicts in the group.",
  "Do not share fake news, rumors, or misleading information.",
  "Respect different opinions, cultures, and perspectives.",
  "English / Bangla only in the main group chat.",
  "Most importantly, have fun — but always respect boundaries.",
  "🚫 Any attempt to divide the community will not be tolerated.",
  "• Encouraging members to leave the community or its official groups.",
  "• Recruiting members into personal, private, or competing groups.",
  "• Creating factions, spreading rumours, or provoking conflicts within the community.",
  "• Using this platform to collect members for external groups or personal interests.",
  "Any member found engaging in such activities may be removed immediately and permanently banned from all community platforms without prior notice."
];

export default createEndpoint({
  description: 'Get BBB community rules and guidelines — public, no auth required',
  inputSchema: z.object({}),
  outputSchema: z.object({
    rules: z.array(z.string()),
    updatedAt: z.string().optional(),
  }),
  execute: async () => {
    const setting = await zite.siteSettings.findOne({ filters: { settingKey: 'community_rules' } });
    if (!setting?.settingValue) {
      return { rules: DEFAULT_RULES };
    }
    try {
      const parsed = JSON.parse(setting.settingValue);
      return {
        rules: parsed.rules ?? DEFAULT_RULES,
        updatedAt: parsed.updatedAt,
      };
    } catch {
      return { rules: DEFAULT_RULES };
    }
  },
});
