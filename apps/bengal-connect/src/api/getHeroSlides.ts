import { z } from 'zod';
import { createEndpoint, HeroSlides } from 'zite-integrations-backend-sdk';

// Reliable Wikimedia Commons image URLs for Kolkata landmarks (used as defaults)
const DEFAULT_SLIDES = [
  {
    label: 'Durga Puja',
    caption: 'The grandest festival of Bengal',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/2c/Durga_Puja_Kolkata_2012_Sreebhumi.jpg/1280px-Durga_Puja_Kolkata_2012_Sreebhumi.jpg',
    sortOrder: 1,
  },
  {
    label: 'Howrah Bridge',
    caption: 'The iconic bridge of Kolkata',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/4b/Howrah_bridge_at_dusk.jpg/1280px-Howrah_bridge_at_dusk.jpg',
    sortOrder: 2,
  },
  {
    label: 'Prinsep Ghat',
    caption: 'Evening bliss on the Ganges',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/6a/Prinsep_ghat_at_dusk.jpg/1280px-Prinsep_ghat_at_dusk.jpg',
    sortOrder: 3,
  },
  {
    label: 'Kolkata Streets',
    caption: 'The City of Joy, alive and vibrant',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b7/Kolkata_street_view.jpg/1280px-Kolkata_street_view.jpg',
    sortOrder: 4,
  },
  {
    label: 'Indian Coffee House',
    caption: 'Where ideas were born over adda',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/5a/Indian_Coffee_House%2C_College_Street%2C_Kolkata.jpg/1280px-Indian_Coffee_House%2C_College_Street%2C_Kolkata.jpg',
    sortOrder: 5,
  },
];

const slideSchema = z.object({
  id: z.string(),
  label: z.string().optional(),
  caption: z.string().optional(),
  imageUrl: z.string().optional(),
  sortOrder: z.number().optional(),
  active: z.boolean().optional(),
});

export default createEndpoint({
  description: 'Get hero slides for homepage (DB records if any, else defaults)',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    slides: z.array(slideSchema),
    usingDefaults: z.boolean(),
  }),
  execute: async () => {
    const { records } = await HeroSlides.findAll({ filters: { active: true } });
    if (records.length > 0) {
      const sorted = [...records].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
      return { slides: sorted, usingDefaults: false };
    }
    // Return defaults as fake records so the homepage shape is consistent
    const defaults = DEFAULT_SLIDES.map((s, i) => ({ id: `default-${i}`, ...s, active: true }));
    return { slides: defaults, usingDefaults: true };
  },
});
