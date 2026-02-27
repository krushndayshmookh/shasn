import type { Zone } from './types';

// ─── Board Zones ─────────────────────────────────────────────────────────────

export const ZONES: Zone[] = [
  {
    id: 'capital',
    name: 'Capital City',
    voterSlots: 8,
    volatileSlots: [6, 7],
    majorityThreshold: 5,
    adjacentZones: ['media_hub', 'factory', 'university'],
    gridCol: 2,
    gridRow: 1,
  },
  {
    id: 'factory',
    name: 'Factory District',
    voterSlots: 6,
    volatileSlots: [4, 5],
    majorityThreshold: 4,
    adjacentZones: ['capital', 'harbor', 'suburbs'],
    gridCol: 1,
    gridRow: 2,
  },
  {
    id: 'harbor',
    name: 'The Harbor',
    voterSlots: 5,
    volatileSlots: [4],
    majorityThreshold: 3,
    adjacentZones: ['factory', 'market', 'border'],
    gridCol: 1,
    gridRow: 3,
  },
  {
    id: 'university',
    name: 'University Quarter',
    voterSlots: 6,
    volatileSlots: [4, 5],
    majorityThreshold: 4,
    adjacentZones: ['capital', 'market', 'highlands'],
    gridCol: 3,
    gridRow: 2,
  },
  {
    id: 'market',
    name: 'Market Square',
    voterSlots: 7,
    volatileSlots: [5, 6],
    majorityThreshold: 4,
    adjacentZones: ['university', 'harbor', 'suburbs', 'media_hub'],
    gridCol: 2,
    gridRow: 3,
  },
  {
    id: 'highlands',
    name: 'The Highlands',
    voterSlots: 5,
    volatileSlots: [3, 4],
    majorityThreshold: 3,
    adjacentZones: ['university', 'border'],
    gridCol: 3,
    gridRow: 3,
  },
  {
    id: 'border',
    name: 'Border Town',
    voterSlots: 5,
    volatileSlots: [4],
    majorityThreshold: 3,
    adjacentZones: ['harbor', 'highlands', 'suburbs'],
    gridCol: 1,
    gridRow: 4,
  },
  {
    id: 'media_hub',
    name: 'Media Hub',
    voterSlots: 6,
    volatileSlots: [4, 5],
    majorityThreshold: 4,
    adjacentZones: ['capital', 'market', 'suburbs'],
    gridCol: 3,
    gridRow: 1,
  },
  {
    id: 'suburbs',
    name: 'The Suburbs',
    voterSlots: 7,
    volatileSlots: [5, 6],
    majorityThreshold: 4,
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

// ─── Ideologue Power Thresholds ───────────────────────────────────────────────
// Only 2 tiers: 4 cards (L4) and 6 cards (L6)

export const POWER_THRESHOLDS = [4, 6];

// Descriptions of powers at each threshold (per rulebook)
export const IDEOLOGUE_POWERS: Record<string, Record<number, string>> = {
  capitalist: {
    4: 'Open Market: Trade 1 resource with the reserve for any 2 resources of your choice.',
    6: 'Land Grab: Evict up to 2 voters from the board (including majority voters). Evicted voters return to owner\'s hand.',
  },
  showstopper: {
    4: 'Echo Chamber: Gain +1 bonus voter per Vote Bank Card you buy this turn, up to 3 cards.',
    6: 'Targeted Marketing: Spend 2 Media Attention + 3 any resources to convert 2 opponent voters in the same zone into yours (including majority voters).',
  },
  supremo: {
    4: 'Donations: Snatch up to 2 resources from other players (no trade, just take).',
    6: 'Civil Disobedience: Spend 1 resource to discard an opponent\'s voter (including majority voters), up to 2× per turn.',
  },
  idealist: {
    4: 'Blind Faith: The marked resource on Vote Bank Cards costs 0 for you, up to 3 cards per turn.',
    6: 'Mass Mobilisation: You may gerrymander 2 voters per majority held instead of 1.',
  },
};

// Passive power: every 2 cards of a type = +1 matching resource per turn
// Matching resources: capitalist→campaignFunds, showstopper→mediaAttention, supremo→streetClout, idealist→publicTrust
export const IDEOLOGUE_PASSIVE_RESOURCE: Record<string, string> = {
  capitalist: 'campaignFunds',
  showstopper: 'mediaAttention',
  supremo: 'streetClout',
  idealist: 'publicTrust',
};

// ─── Game Config ──────────────────────────────────────────────────────────────

export const GAME_CONFIG = {
  MIN_PLAYERS: 2,
  MAX_PLAYERS: 5,
  CONSPIRACY_SHOP_SIZE: 4,   // visible conspiracy cards at once
  HQ_MAT_SIZE: 3,            // vote bank cards face-up on HQ Mat
  RESOURCE_CAP: 12,          // max total resources a player can hold
  AI_TURN_DELAY_MS: 1200,
  TOTAL_ZONES: 9,
  BETWEEN_TURNS_TIMEOUT_MS: 15000, // 15s window for between-turns conspiracy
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

export const IDEOLOGUE_LABELS: Record<string, string> = {
  capitalist: 'Capitalist',
  showstopper: 'Showman',
  supremo: 'Supremo',
  idealist: 'Idealist',
};

export const IDEOLOGUE_COLORS: Record<string, string> = {
  capitalist: '#f39c12',
  showstopper: '#e91e63',
  supremo: '#9c27b0',
  idealist: '#4caf50',
};
