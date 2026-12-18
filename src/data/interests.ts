import type { IconName } from '@/components/icon';

/** What people can say they're into, with a line icon each. Same list as the API's (backend src/lib/interests.ts). */
export const interests: [IconName, string][] = [
  ['music', 'Music'], ['smile', 'Comedy'], ['sparkle', 'Dance'], ['games', 'Games'], ['utensils', 'Food'], ['shirt', 'Fashion'],
  ['wand', 'Beauty'], ['ball', 'Sports'], ['dumbbell', 'Fitness'], ['plane', 'Travel'], ['chat', 'Talk shows'], ['mic', 'Podcasts'],
  ['sun', 'Faith'], ['laptop', 'Tech'], ['palette', 'Art'], ['book', 'Books'], ['film', 'Movies'], ['camera', 'Photography'],
  ['paw', 'Pets'], ['car', 'Cars'], ['briefcase', 'Business'], ['cap', 'Education'], ['leaf', 'Nature'], ['news', 'News'],
  ['heart', 'Dating'], ['users', 'Family'],
];

/** The icon for an interest. */
export const interestIcon = (name: string): IconName => interests.find(([, n]) => n === name)?.[0] ?? 'sparkle';
