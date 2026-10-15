export const GENDERS = ['Male', 'Female', 'Non-binary / Third gender'] as const;

/** Only these registration answers unlock the Match Lab. */
export function isMatchLabGender(g?: string | null) {
  return (GENDERS as readonly string[]).some(x => x.toLowerCase() === (g ?? '').trim().toLowerCase());
}
export const LIFESTYLE = ['Early bird', 'Night owl', 'Fitness lover', 'Foodie', 'Homebody', 'Social butterfly', 'Traveller', 'Vegetarian', 'Non-vegetarian', 'Non-smoker', 'Teetotaler', 'Pet lover'];
export const HOBBIES = ['Music', 'Dance', 'Reading', 'Movies', 'Cooking', 'Travel', 'Photography', 'Art', 'Sports', 'Trekking', 'Gaming', 'Theatre', 'Writing', 'Adda', 'Volunteering'];
export const PERSONALITY = ['Introvert', 'Extrovert', 'Ambivert', 'Funny', 'Calm', 'Adventurous', 'Romantic', 'Practical', 'Creative', 'Ambitious', 'Family-oriented', 'Spiritual'];
export const REJECT_REASONS = ['Interests don\'t match', 'Lifestyle differences', 'Age preference', 'Location too far', 'Expectations don\'t align', 'Other'];
export const REPORT_REASONS = ['Inappropriate behaviour', 'Harassment', 'Fake profile', 'Made me uncomfortable', 'Other'];
