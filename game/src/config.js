// Configuration and geometry constants for THE ICE REMEMBERS.
// Logical canvas is 1280x480 with a full horizontal curling sheet: hack on the left,
// large saturated house on the right, boards and crowd framing top and bottom,
// and dedicated HUD rails so gameplay never overlaps unreadable clutter.

export const CANVAS = {
  width: 1280,
  height: 480,
};

export const STEP = 1 / 60;
export const MAX_FRAME_DT = 0.25;

// Team indices: 0 = player (Scarlet), 1 = rival AI (Gold).
export const TEAM_PLAYER = 0;
export const TEAM_RIVAL = 1;

export const TEAMS = [
  {
    id: TEAM_PLAYER,
    name: 'YOU',
    club: 'SCARLET',
    color: '#c92a2a',
    bright: '#ef4747',
    deep: '#7c1616',
    handleLight: '#ff7a7a',
    ribbonCore: 'rgba(244, 78, 78, 0.56)',
    ribbonEdge: 'rgba(255, 198, 198, 0.72)',
    ribbonGlow: 'rgba(220, 44, 44, 0.30)',
    badgeBg: '#8e1b1b',
    badgeText: '#fff3e6',
  },
  {
    id: TEAM_RIVAL,
    name: 'RIVAL',
    club: 'GOLD',
    color: '#d99b16',
    bright: '#f7c948',
    deep: '#7a5207',
    handleLight: '#ffe794',
    ribbonCore: 'rgba(244, 190, 44, 0.56)',
    ribbonEdge: 'rgba(255, 241, 184, 0.75)',
    ribbonGlow: 'rgba(226, 166, 20, 0.30)',
    badgeBg: '#926409',
    badgeText: '#fff9e6',
  },
];

// Sheet layout inside 1280x480:
// Top HUD scoreboard occupies y = 0..56.
// Top spectator stand + wood dasher board occupies y = 56..86.
// Playable ice sheet runs y = 86..406 (height = 320px, center y = 246).
// Compressed horizontal proportions keep action dense across the whole frame, keep the full
// 288px house unclipped (right edge 1102), and reserve back-house space (1118..1206) for the Hero Skip!
export const SHEET = {
  left: 112,
  right: 1206,
  top: 86,
  bottom: 406,
  centerY: 246,
  width: 1094,
  height: 320,

  // Key curling lines along X (pixels) — compact delivery/mid-sheet so action fills the frame!
  hackX: 146,
  deliveryX: 168,
  nearHogX: 274,
  farHogX: 598,
  teeX: 958,
  backX: 1118,

  // Scale reference: from farHogX (598) to teeX (958) is 360 px ~ 6.40 m (21 ft).
  pixelsPerMeter: 56.2,
};

// Large iconic house on the right side of the sheet (288px diameter = 144px radius, zero clipping).
export const HOUSE = {
  x: SHEET.teeX,
  y: SHEET.centerY,
  r12: 144, // 12-foot outer ring (blue) — right edge 1102, 104px inside right board!
  r8: 96,   // 8-foot middle ring (white)
  r4: 48,   // 4-foot inner ring (red)
  button: 16,
  pin: 4,
};

// Free Guard Zone: between far hog line and tee line, outside the 12-foot house.
export const FGZ = {
  minX: SHEET.farHogX,
  maxX: SHEET.teeX,
  maxProtectedThrows: 4, // First 4 total stones of the end protect opponent FGZ guards
};

// Stone dimensions and physics defaults (~25% larger sculpted granite presence, 44px diameter).
export const STONE = {
  radius: 22,
  diameter: 44,
  mass: 1.0,
  restitution: 0.91,
  stopSpeed: 3.4,          // px/s below which stone settles to rest
  maxSpeed: 640,           // px/s ceiling for peel shots
  minThrowSpeed: 248,      // px/s shortest guard (just under far hog if under-thrown)
  maxThrowSpeed: 585,      // px/s hardest peel
  spinVisualScale: 0.036,  // angular rotation per frame speed
};

// Physics tuning constants for realistic slide, late-breaking curl, and lane memory.
export const PHYSICS = {
  baseDecel: 68.0,            // px/s^2 baseline friction on pebbled ice
  speedDrag: 0.00018,         // mild velocity-proportional pebble drag
  baseCurlAccel: 18.5,        // lateral acceleration at mid speed
  lateCurlBoost: 1.48,        // curl intensifies as stone slows down
  lateCurlThreshold: 195,     // px/s where late break ramps strongly

  // Sweeping bonuses while actively sweeping ahead of a stone.
  sweepFrictionFactor: 0.66,  // 34% less friction while sweeping
  sweepCurlFactor: 0.54,      // 46% less curl while sweeping

  // Remembered lane field effects (THE ONE STRANGE LAW).
  laneFrictionReduction: 0.34, // up to 34% less friction inside a max-polished lane
  laneCurlReduction: 0.48,     // up to 48% less curl inside a max-polished lane
  laneEdgeKickStrength: 44.0,  // lateral kick acceleration when crossing a scraped lane ridge
  laneEdgeThreshold: 0.16,     // minimum polish gradient to trigger an edge kick
  laneMinCarryTrack: 0.14,     // polish threshold to count as riding a remembered lane
};

// Sweeper stamina mechanics.
export const SWEEP = {
  maxStamina: 100,
  drainPerSecond: 34,
  recoverPerSecond: 20,
  minToStart: 8,
  brushRadius: 24,            // px width of lane painted by brooms
  paintRate: 0.92,            // polish deposited per second of active sweeping
  naturalSlidePolish: 0.04,   // faint sheen even an unswept stone leaves
};

// Ice Memory Grid resolution covering the playable sheet.
export const MEMORY_GRID = {
  cols: 148,
  rows: 44,
  minPersistentPolish: 0.18, // lanes above this never fully vanish between ends
  defaultEndDecay: 0.87,     // retained intensity each end
  maxRibbons: 160,           // ring buffer for visual ribbons
};

// Match structure constants.
export const RULES = {
  endsPerMatch: 8,
  stonesPerTeam: 8,
  totalStonesPerEnd: 16,
  campaignRinks: 12,
  campaignTotalEnds: 96,
  campaignMaxLanes: 1536, // 12 rinks * 8 ends * 16 stones
};

// Weight bands for the big weight gauge and shot naming (calibrated to compressed sheet zones).
export const WEIGHT_BANDS = [
  { id: 'GUARD',  label: 'GUARD',  min: 0.00, max: 0.24, speedMin: 248, speedMax: 318, color: '#58b4ae', desc: 'Short front protection' },
  { id: 'DRAW',   label: 'DRAW',   min: 0.24, max: 0.50, speedMin: 318, speedMax: 374, color: '#45a365', desc: 'Soft into the rings' },
  { id: 'FREEZE', label: 'FREEZE', min: 0.50, max: 0.64, speedMin: 374, speedMax: 416, color: '#e0a81c', desc: 'Tick and rest tight' },
  { id: 'HIT',    label: 'HIT',    min: 0.64, max: 0.83, speedMin: 416, speedMax: 488, color: '#e07a24', desc: 'Controlled takeout' },
  { id: 'PEEL',   label: 'PEEL',   min: 0.83, max: 1.00, speedMin: 488, speedMax: 585, color: '#d63939', desc: 'Heavy clear-out blast' },
];

// Map normalized weight [0..1] to launch speed (px/s).
export function weightToSpeed(weightNorm) {
  const w = Math.max(0, Math.min(1, weightNorm));
  for (let i = 0; i < WEIGHT_BANDS.length; i += 1) {
    const b = WEIGHT_BANDS[i];
    if (w <= b.max || i === WEIGHT_BANDS.length - 1) {
      const span = Math.max(0.0001, b.max - b.min);
      const t = (w - b.min) / span;
      return b.speedMin + t * (b.speedMax - b.speedMin);
    }
  }
  return STONE.minThrowSpeed;
}

// Inverse mapping from launch speed (px/s) back to normalized weight [0..1].
export function speedToWeight(speed) {
  const s = Math.max(STONE.minThrowSpeed, Math.min(STONE.maxThrowSpeed, speed));
  for (let i = 0; i < WEIGHT_BANDS.length; i += 1) {
    const b = WEIGHT_BANDS[i];
    if (s <= b.speedMax || i === WEIGHT_BANDS.length - 1) {
      const span = Math.max(0.0001, b.speedMax - b.speedMin);
      const t = (s - b.speedMin) / span;
      return b.min + t * (b.max - b.min);
    }
  }
  return 0.4;
}

// Lookup the named weight band for a normalized weight [0..1].
export function getWeightBand(weightNorm) {
  const w = Math.max(0, Math.min(1, weightNorm));
  for (let i = 0; i < WEIGHT_BANDS.length; i += 1) {
    if (w <= WEIGHT_BANDS[i].max) return WEIGHT_BANDS[i];
  }
  return WEIGHT_BANDS[WEIGHT_BANDS.length - 1];
}

// Tasteful saturated palette: deep teal rink surround, warm wood boards, cream pebbled ice.
export const PALETTE = {
  surroundDark: '#0b2b34',
  surroundMid: '#123e4a',
  surroundLight: '#1c5664',
  woodDark: '#5b361a',
  woodMid: '#8a5528',
  woodLight: '#b97a42',
  woodHighlight: '#d9a46d',
  iceBase: '#f3efe2',
  iceCool: '#e9ede9',
  iceWarm: '#f7f2e4',
  iceLine: '#2c4c5d',
  hogLine: '#b8322a',
  ringBlue: '#1c5ea8',
  ringBlueDark: '#14447c',
  ringWhite: '#f8f6ee',
  ringRed: '#c92e2e',
  ringRedDark: '#991e1e',
  buttonGold: '#f2dfb0',
  hudBg: 'rgba(10, 32, 40, 0.94)',
  hudPanel: 'rgba(15, 45, 55, 0.92)',
  hudBorder: 'rgba(182, 214, 214, 0.28)',
  hudGoldBorder: 'rgba(242, 198, 72, 0.65)',
  textCream: '#f7f3e6',
  textMuted: '#a6c4c7',
  textWarm: '#f5d27a',
};

// Interactive HUD hit rectangles in logical 1280x480 space.
export const HUD_RECTS = {
  // Left vertical rail (x = 8..104, y = 62..418)
  weightGauge: { x: 10, y: 122, w: 86, h: 174 },
  turnToggle:  { x: 10, y: 304, w: 86, h: 34 },
  staminaBar:  { x: 10, y: 346, w: 86, h: 30 },
  muteBtn:     { x: 10, y: 382, w: 40, h: 28 },
  ladderBtn:   { x: 56, y: 382, w: 40, h: 28 },

  // Top scoreboard bar
  scoreboard:  { x: 0, y: 0, w: 1280, h: 56 },

  // Bottom three Shot-Call Cards (placed over bottom apron, clear of house)
  shotCards: [
    { x: 112, y: 416, w: 222, h: 50 },
    { x: 342, y: 416, w: 222, h: 50 },
    { x: 572, y: 416, w: 222, h: 50 },
  ],

  // Rival portrait + speech card (bottom-right apron)
  rivalCard:   { x: 804, y: 412, w: 306, h: 56 },

  // Action button (Next End / Next Rink / Throw)
  actionBtn:   { x: 1118, y: 416, w: 152, h: 48 },

  // Consequence banner (cleanly below top wood board & venue sign at y=92, clear of right house!)
  banner:      { x: 132, y: 92, w: 660, h: 48 },
};

export const STORAGE_KEY = 'the_ice_remembers_curling_v1';
