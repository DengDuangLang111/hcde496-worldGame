export const COLORS = [
  0x00c8ff, 0xff00ff, 0x00ff88, 0xffaa00,
  0xff4444, 0x8844ff, 0x44ff44, 0xff8844,
];

export const AVAILABLE_AVATARS = [
  { emoji: '\u{1F60A}', label: 'Happy' },
  { emoji: '\u{1F60E}', label: 'Cool' },
  { emoji: '\u{1F913}', label: 'Nerd' },
  { emoji: '\u{1F604}', label: 'Joyful' },
  { emoji: '\u{1F3AD}', label: 'Artist' },
  { emoji: '\u{1F31F}', label: 'Star' },
  { emoji: '\u{1F3A8}', label: 'Creative' },
  { emoji: '\u{1F3AE}', label: 'Gamer' },
];

export const AI_WORDS = [
  'Sky', 'Ocean', 'Music', 'Dream', 'Fire', 'Star', 'Wind',
  'Light', 'Dance', 'Hope', 'Moon', 'River', 'Cloud', 'Forest', 'Thunder',
];

export const TURN_TIME_LIMIT = 5000;
export const SELECTION_TIME_LIMIT = 3000;
export const PLAYER_SELECT_WEIGHT = 0.5; // 50% chance AI picks the human player

const NAME_PREFIX = [
  'Cosmic', 'Stellar', 'Nebula', 'Galaxy', 'Nova',
  'Astro', 'Quantum', 'Zenith', 'Phoenix', 'Aurora',
];
const NAME_SUFFIX = [
  'Dreamer', 'Thinker', 'Explorer', 'Voyager', 'Seeker',
  'Wanderer', 'Pioneer', 'Visionary', 'Creator', 'Mystic',
];

export function generatePlayerName() {
  const prefix = NAME_PREFIX[Math.floor(Math.random() * NAME_PREFIX.length)];
  const suffix = NAME_SUFFIX[Math.floor(Math.random() * NAME_SUFFIX.length)];
  return `${prefix} ${suffix}`;
}
