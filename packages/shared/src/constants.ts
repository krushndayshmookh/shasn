import type { Zone, VoterCard } from './types';

// ─── Board Zones ─────────────────────────────────────────────────────────────

export const ZONES: Zone[] = [
  {
    id: 'capital',
    name: 'Capital City',
    voterSlots: 8,
    majorityThreshold: 5,
    isVolatile: false,
    adjacentZones: ['media_hub', 'factory', 'university'],
    gridCol: 2,
    gridRow: 1,
  },
  {
    id: 'factory',
    name: 'Factory District',
    voterSlots: 6,
    majorityThreshold: 4,
    isVolatile: true,
    adjacentZones: ['capital', 'harbor', 'suburbs'],
    gridCol: 1,
    gridRow: 2,
  },
  {
    id: 'harbor',
    name: 'The Harbor',
    voterSlots: 5,
    majorityThreshold: 3,
    isVolatile: false,
    adjacentZones: ['factory', 'market', 'border'],
    gridCol: 1,
    gridRow: 3,
  },
  {
    id: 'university',
    name: 'University Quarter',
    voterSlots: 6,
    majorityThreshold: 4,
    isVolatile: true,
    adjacentZones: ['capital', 'market', 'highlands'],
    gridCol: 3,
    gridRow: 2,
  },
  {
    id: 'market',
    name: 'Market Square',
    voterSlots: 7,
    majorityThreshold: 4,
    isVolatile: false,
    adjacentZones: ['university', 'harbor', 'suburbs', 'media_hub'],
    gridCol: 2,
    gridRow: 3,
  },
  {
    id: 'highlands',
    name: 'The Highlands',
    voterSlots: 5,
    majorityThreshold: 3,
    isVolatile: true,
    adjacentZones: ['university', 'border'],
    gridCol: 3,
    gridRow: 3,
  },
  {
    id: 'border',
    name: 'Border Town',
    voterSlots: 5,
    majorityThreshold: 3,
    isVolatile: false,
    adjacentZones: ['harbor', 'highlands', 'suburbs'],
    gridCol: 1,
    gridRow: 4,
  },
  {
    id: 'media_hub',
    name: 'Media Hub',
    voterSlots: 6,
    majorityThreshold: 4,
    isVolatile: true,
    adjacentZones: ['capital', 'market', 'suburbs'],
    gridCol: 3,
    gridRow: 1,
  },
  {
    id: 'suburbs',
    name: 'The Suburbs',
    voterSlots: 7,
    majorityThreshold: 4,
    isVolatile: false,
    adjacentZones: ['factory', 'market', 'border', 'media_hub'],
    gridCol: 2,
    gridRow: 4,
  },
];

// ─── Player Colors ────────────────────────────────────────────────────────────

export const PLAYER_COLORS = [
  '#e74c3c', // Red
  '#3498db', // Blue
  '#2ecc71', // Green
  '#f39c12', // Orange
  '#9b59b6', // Purple
];

export const PLAYER_COLOR_NAMES = ['Red', 'Blue', 'Green', 'Orange', 'Purple'];

// ─── Voter Cards Shop ─────────────────────────────────────────────────────────

export const VOTER_CARDS: VoterCard[] = [
  // 1-peg cards
  {
    id: 'vc_door_knocker',
    name: 'Door Knocker',
    pegs: 1,
    cost: { campaignFunds: 1 },
    description: 'Old-fashioned ground game. Place 1 voter.',
  },
  {
    id: 'vc_pamphlet',
    name: 'Pamphlet Drop',
    pegs: 1,
    cost: { mediaAttention: 1 },
    description: 'Flood the zone with flyers. Place 1 voter.',
  },
  {
    id: 'vc_local_leader',
    name: 'Local Leader',
    pegs: 1,
    cost: { publicTrust: 1 },
    description: 'A respected community figure endorses you. Place 1 voter.',
  },
  {
    id: 'vc_street_team',
    name: 'Street Team',
    pegs: 1,
    cost: { streetClout: 1 },
    description: 'Boots on the ground. Place 1 voter.',
  },
  // 2-peg cards
  {
    id: 'vc_paid_ad',
    name: 'Paid Advertisement',
    pegs: 2,
    cost: { campaignFunds: 2 },
    description: 'Money talks loudly. Place 2 voters.',
  },
  {
    id: 'vc_rally',
    name: 'Community Rally',
    pegs: 2,
    cost: { publicTrust: 1, streetClout: 1 },
    description: 'Bring the people together. Place 2 voters.',
  },
  {
    id: 'vc_press_conf',
    name: 'Press Conference',
    pegs: 2,
    cost: { mediaAttention: 2 },
    description: 'All eyes on you. Place 2 voters.',
  },
  {
    id: 'vc_union',
    name: 'Union Support',
    pegs: 2,
    cost: { campaignFunds: 1, streetClout: 1 },
    description: 'Organised labour backs you. Place 2 voters.',
  },
  {
    id: 'vc_town_hall',
    name: 'Town Hall Meeting',
    pegs: 2,
    cost: { publicTrust: 2 },
    description: 'Earn trust face-to-face. Place 2 voters.',
  },
  // 3-peg cards
  {
    id: 'vc_corporate_donor',
    name: 'Corporate Donor',
    pegs: 3,
    cost: { campaignFunds: 3 },
    description: 'Big money, big influence. Place 3 voters.',
  },
  {
    id: 'vc_mass_rally',
    name: 'Mass Rally',
    pegs: 3,
    cost: { streetClout: 2, publicTrust: 1 },
    description: 'Thousands fill the streets. Place 3 voters.',
  },
  {
    id: 'vc_media_blitz',
    name: 'Media Blitz',
    pegs: 3,
    cost: { mediaAttention: 2, campaignFunds: 1 },
    description: 'Saturate every screen. Place 3 voters.',
  },
  {
    id: 'vc_grassroots',
    name: 'Grassroots Drive',
    pegs: 3,
    cost: { campaignFunds: 1, mediaAttention: 1, publicTrust: 1, streetClout: 1 },
    description: 'A true coalition of the people. Place 3 voters.',
  },
];

// ─── Ideologue Power Thresholds ───────────────────────────────────────────────

export const POWER_THRESHOLDS = [3, 6, 9, 12];

// Descriptions of powers at each threshold
export const IDEOLOGUE_POWERS: Record<string, Record<number, string>> = {
  capitalist: {
    3: 'Tax Break: Gain +1 Campaign Fund whenever you buy a voter card.',
    6: 'Investor Class: Your 3-peg voter cards cost 1 less Campaign Fund.',
    9: 'Monopoly: Once per turn, steal 1 Campaign Fund from any player.',
    12: 'Economic Dominance: Immune to conspiracy cards that drain resources.',
  },
  showstopper: {
    3: 'Spotlight: Gain +1 Media Attention at the start of each turn.',
    6: 'Prime Time: Your press conference and media blitz cards place 1 extra voter.',
    9: 'Viral Moment: After placing voters, may move 1 voter to an adjacent zone.',
    12: 'Celebrity Status: Draw 2 ideology cards, choose which to answer.',
  },
  supremo: {
    3: 'Iron Fist: Once per turn, remove 1 non-majority voter from any zone.',
    6: 'Gerrymandering Expert: After forming a majority, move 2 voters instead of 1.',
    9: 'State Control: May freeze one zone (no new voters) for one turn.',
    12: 'Absolute Power: After any majority forms (even opponents), gain 2 of any resource.',
  },
  idealist: {
    3: 'Grass Roots: Gain +1 Public Trust at the start of each turn.',
    6: 'People Power: Street Team and Local Leader cards each place 1 extra voter.',
    9: 'Coalition Builder: Once per turn, move one of your voters to any adjacent zone free.',
    12: 'Revolution: Once per game, place 3 voters in any zone for free.',
  },
};

// ─── Game Config ──────────────────────────────────────────────────────────────

export const GAME_CONFIG = {
  MIN_PLAYERS: 2,
  MAX_PLAYERS: 5,
  CONSPIRACY_SHOP_SIZE: 4,    // visible conspiracy cards at once
  STARTING_RESOURCES: {
    campaignFunds: 2,
    mediaAttention: 2,
    publicTrust: 2,
    streetClout: 2,
  } as import('./types').Resources,
  AI_TURN_DELAY_MS: 1200,
  TOTAL_ZONES: 9,
};

// ─── Resource Icons ───────────────────────────────────────────────────────────

export const RESOURCE_ICONS: Record<string, string> = {
  campaignFunds: '💰',
  mediaAttention: '📺',
  publicTrust: '🤝',
  streetClout: '✊',
};

export const RESOURCE_LABELS: Record<string, string> = {
  campaignFunds: 'Campaign Funds',
  mediaAttention: 'Media Attention',
  publicTrust: 'Public Trust',
  streetClout: 'Street Clout',
};

export const IDEOLOGUE_ICONS: Record<string, string> = {
  capitalist: '🏦',
  showstopper: '🎭',
  supremo: '⚡',
  idealist: '🌿',
};

export const IDEOLOGUE_COLORS: Record<string, string> = {
  capitalist: '#f39c12',
  showstopper: '#e91e63',
  supremo: '#9c27b0',
  idealist: '#4caf50',
};
