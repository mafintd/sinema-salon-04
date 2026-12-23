// Shared world geometry, seats, palettes, side rooms, and multiplayer constants

export const WORLD = {
  // Main Cinema Hall (SALON 04)
  HALL_HALF_W: 9.5,
  HALL_Z_MIN: -12.2,
  HALL_Z_MAX: 10.5,
  HALL_CEIL_Y: 6.4,

  // Side Rooms (Left: Büfe & Atari, Right: UNO Salonu)
  SIDE_ROOM_Y: -0.40,
  SIDE_ROOM_Z_MIN: 0.0,
  SIDE_ROOM_Z_MAX: 9.2,
  SIDE_ROOM_DEPTH: 10.0,
  SIDE_ROOM_CEIL_Y: 4.1,
  SIDE_PORTAL_Z_MIN: 3.2,
  SIDE_PORTAL_Z_MAX: 6.4,

  // Cinema screen (exact 16:9)
  SCREEN_W: 11.2,
  SCREEN_H: 6.3,
  SCREEN_Y: 1.45,
  SCREEN_Z: -11.4,

  // Player physics
  EYE_HEIGHT: 1.62,
  SEAT_EYE_OFFSET: 1.18,
  PLAYER_RADIUS: 0.36,
  WALK_SPEED: 4.8,
  SPRINT_SPEED: 7.2,
  JUMP_VELOCITY: 5.4,
  GRAVITY: -16.5,

  // Spawn inside Salon 04 back gallery overlooking the unified center seats & screen
  SPAWN: { x: 0, y: 0, z: 8.6, yaw: 0 },
};

// Unified Center Seating Block (5 rows x 8 seats = 40 seats)
// Wide walking aisles sit strictly on Left (X < -5.05) and Right (X > +5.05)
export const SEAT_ROWS = [
  { label: 'A', z: -3.0, floorY: -1.95 },
  { label: 'B', z: -0.9, floorY: -1.55 },
  { label: 'C', z: 1.2,  floorY: -1.15 },
  { label: 'D', z: 3.3,  floorY: -0.75 },
  { label: 'E', z: 5.4,  floorY: -0.35 },
];

export const SEAT_XS = [-3.99, -2.85, -1.71, -0.57, 0.57, 1.71, 2.85, 3.99];

export const UNO_TABLE = {
  x: 14.5,
  y: WORLD.SIDE_ROOM_Y,
  z: 4.6,
  radius: 1.35,
  topY: 0.42, // world Y of felt tabletop surface
};

export const UNO_SEATS = [
  { id: 'UNO-1', index: 0, x: 14.5,  y: WORLD.SIDE_ROOM_Y, z: 6.45, yaw: 0,           standX: 14.5,  standZ: 7.35, occupiedBy: null },
  { id: 'UNO-2', index: 1, x: 14.5,  y: WORLD.SIDE_ROOM_Y, z: 2.75, yaw: Math.PI,     standX: 14.5,  standZ: 1.85, occupiedBy: null },
  { id: 'UNO-3', index: 2, x: 12.65, y: WORLD.SIDE_ROOM_Y, z: 4.6,  yaw: -Math.PI / 2, standX: 11.75, standZ: 4.6,  occupiedBy: null },
  { id: 'UNO-4', index: 3, x: 16.35, y: WORLD.SIDE_ROOM_Y, z: 4.6,  yaw: Math.PI / 2,  standX: 17.25, standZ: 4.6,  occupiedBy: null },
];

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

function getHallFloorHeight(x, z) {
  if (z >= 6.8) return 0.0;
  // Walkable burgundy stage + smooth step-up ramp along front edge (|x| <= 7.45)
  if (z <= -9.0 && Math.abs(x) <= 7.45) {
    if (z <= -9.45) return -1.74;
    const t = (-9.0 - z) / (-9.0 - (-9.45));
    return -2.25 + (0.51 * Math.max(0, Math.min(1, t)));
  }
  if (z <= -4.1) return -2.25;

  // Left & Right side walking aisles -> smooth walkable ramps!
  if (Math.abs(x) > 5.05) {
    const t = (6.8 - z) / (6.8 - (-4.1));
    return -2.25 * Math.max(0, Math.min(1, t));
  }

  // Unified center seating block tiers
  for (let i = 0; i < SEAT_ROWS.length; i++) {
    const row = SEAT_ROWS[i];
    if (z >= row.z - 1.05 && z <= row.z + 1.05) {
      return row.floorY;
    }
  }

  const t = (6.8 - z) / (6.8 - (-4.1));
  return -2.25 * Math.max(0, Math.min(1, t));
}

// Smooth floor elevation function for Salon 04 + Left/Right side rooms
export function getFloorHeightAt(x, z) {
  const ax = Math.abs(x);
  if (ax >= 9.3) return WORLD.SIDE_ROOM_Y;

  const hallY = getHallFloorHeight(x, z);

  // Smooth transition ramp across the side-room portal threshold (|x| 8.6 -> 9.3, z 3.0 -> 6.6)
  if (ax > 8.6 && z >= 3.0 && z <= 6.6) {
    const blend = (ax - 8.6) / (9.3 - 8.6);
    return hallY + (WORLD.SIDE_ROOM_Y - hallY) * blend;
  }

  return hallY;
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
  { name: 'Sinema Kurdu',     seatId: 'A2', hairStyle: 'short',  hairColor: '#231b1d', skinColor: '#e5b899', shirtColor: '#2b5d82' },
  { name: 'Mısır Sever',      seatId: 'B7', hairStyle: 'curly',  hairColor: '#4a2e1f', skinColor: '#f6d4bc', shirtColor: '#c98834' },
  { name: 'Film Eleştirmeni', seatId: 'C1', hairStyle: 'parted', hairColor: '#8c5a32', skinColor: '#cfa07e', shirtColor: '#39404f' },
  { name: 'Gece Kuşu',        seatId: 'C8', hairStyle: 'beanie', hairColor: '#a8342a', skinColor: '#e5b899', shirtColor: '#2d7a5e' },
  { name: 'Nostalji',         seatId: 'D2', hairStyle: 'bun',    hairColor: '#1c1619', skinColor: '#f6d4bc', shirtColor: '#6d458a' },
  { name: 'Patlamış',         seatId: 'D7', hairStyle: 'short',  hairColor: '#d4a756', skinColor: '#e5b899', shirtColor: '#9e2a3b' },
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
