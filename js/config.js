// Shared world geometry, seats, palettes, and multiplayer constants

export const WORLD = {
  // Room extents
  HALL_HALF_W: 9.5,
  HALL_Z_MIN: -12.2,
  HALL_Z_MAX: 10.0,
  HALL_CEIL_Y: 6.2,

  FOYER_HALF_W: 9.5,
  FOYER_Z_MIN: 10.0,
  FOYER_Z_MAX: 21.5,
  FOYER_CEIL_Y: 4.8,

  // Cinema screen (exact 16:9)
  SCREEN_W: 11.2,
  SCREEN_H: 6.3,
  SCREEN_Y: 1.45,
  SCREEN_Z: -11.4,

  // Doorway between Foyer (Z>10) and Hall (Z<10)
  DOOR_Z: 10.0,
  DOOR_HALF_W: 2.05,

  // Player physics
  EYE_HEIGHT: 1.62,
  SEAT_EYE_OFFSET: 1.18,
  PLAYER_RADIUS: 0.36,
  WALK_SPEED: 4.6,
  SPRINT_SPEED: 6.8,

  // Spawn inside foyer looking straight toward Salon 04 entrance
  SPAWN: { x: 0, y: 0, z: 18.6, yaw: 0 },
};

// Tiered seating rows (5 rows x 8 seats = 40 seats)
// Row 0 = Front (A), Row 4 = Back (E, highest — matching screenshot POV!)
export const SEAT_ROWS = [
  { label: 'A', z: -3.0, floorY: -1.95 },
  { label: 'B', z: -0.9, floorY: -1.55 },
  { label: 'C', z: 1.2,  floorY: -1.15 },
  { label: 'D', z: 3.3,  floorY: -0.75 },
  { label: 'E', z: 5.4,  floorY: -0.35 },
];

export const SEAT_XS = [-5.75, -4.47, -3.19, -1.91, 1.91, 3.19, 4.47, 5.75];

export function buildSeatList() {
  const seats = [];
  let idx = 0;
  for (let r = 0; r < SEAT_ROWS.length; r++) {
    const row = SEAT_ROWS[r];
    for (let c = 0; c < SEAT_XS.length; c++) {
      seats.push({
        id: `${row.label}${c + 1}`,
        index: idx++,
        row: r,
        col: c,
        x: SEAT_XS[c],
        y: row.floorY,
        z: row.z,
        occupiedBy: null, // playerId or npcId
      });
    }
  }
  return seats;
}

// Smooth floor elevation function for both Foyer and tiered Cinema Hall
export function getFloorHeightAt(x, z) {
  // Foyer & back cinema walkway are level at Y = 0.0
  if (z >= 6.8) return 0.0;
  // Front pit / stage apron
  if (z <= -4.1) return -2.25;

  // Inside side aisles or center aisle -> smooth walkable ramp!
  const inWalkway = Math.abs(x) < 1.32 || Math.abs(x) > 6.32;
  if (inWalkway) {
    // Linear ramp from Z=6.8 (Y=0.0) down to Z=-4.1 (Y=-2.25)
    const t = (6.8 - z) / (6.8 - (-4.1));
    return -2.25 * Math.max(0, Math.min(1, t));
  }

  // Seating platforms (discrete tiers with gentle lip transitions)
  for (let i = 0; i < SEAT_ROWS.length; i++) {
    const row = SEAT_ROWS[i];
    if (z >= row.z - 1.05 && z <= row.z + 1.05) {
      return row.floorY;
    }
  }
  // Fallback smooth slope
  const t = (6.8 - z) / (6.8 - (-4.1));
  return -2.25 * Math.max(0, Math.min(1, t));
}

export const AVATAR_OPTIONS = {
  hairStyles: [
    { id: 'short', label: 'Kısa' },
    { id: 'parted', label: 'Ayrık' },
    { id: 'curly', label: 'Kıvırcık' },
    { id: 'bun', label: 'Topuz' },
    { id: 'beanie', label: 'Bere' },
  ],
  hairColors: ['#1c1619', '#4a2e1f', '#8c5a32', '#d4a756', '#a8342a', '#3c4b78', '#d9d5d2'],
  skinColors: ['#f6d4bc', '#e5b899', '#cfa07e', '#ab7957', '#7b4f35'],
  shirtColors: ['#9e2a3b', '#2b5d82', '#2d7a5e', '#c98834', '#6d458a', '#39404f', '#c7517a'],
};

export const NPC_PRESETS = [
  { name: 'Sinema Kurdu',     seatId: 'B2', hairStyle: 'short',  hairColor: '#231b1d', skinColor: '#e5b899', shirtColor: '#2b5d82' },
  { name: 'Mısır Sever',      seatId: 'C8', hairStyle: 'curly',  hairColor: '#4a2e1f', skinColor: '#f6d4bc', shirtColor: '#c98834' },
  { name: 'Film Eleştirmeni', seatId: 'A7', hairStyle: 'parted', hairColor: '#8c5a32', skinColor: '#cfa07e', shirtColor: '#39404f' },
  { name: 'Gece Kuşu',        seatId: 'D1', hairStyle: 'beanie', hairColor: '#a8342a', skinColor: '#e5b899', shirtColor: '#2d7a5e' },
  { name: 'Nostalji',         seatId: 'A2', hairStyle: 'bun',    hairColor: '#1c1619', skinColor: '#f6d4bc', shirtColor: '#6d458a' },
  { name: 'Patlamış',         seatId: 'D6', hairStyle: 'short',  hairColor: '#d4a756', skinColor: '#e5b899', shirtColor: '#9e2a3b' },
];

export const JUKEBOX_TRACKS = [
  { id: 0, name: 'Kadife Caz (Lo-Fi)', bpm: 84 },
  { id: 1, name: 'Gece Sineması Synth', bpm: 96 },
  { id: 2, name: 'Nostalji Plak', bpm: 74 },
  { id: 3, name: 'Sessiz (Kapalı)', bpm: 0 },
];

export const PEER_PREFIX = 'kadifesinema04-';

export function randomRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 5; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function sanitizeRoomCode(raw) {
  return (raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 10);
}
