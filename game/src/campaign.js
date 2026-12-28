// 12-Rink Campaign Ladder & Rival Skip Roster for THE ICE REMEMBERS.
// 12 rinks x 8 ends = 96 ends; up to 16 stones per end = 1,536 remembered lanes.
// Each rink has distinct ice physics (pebble friction, curl, lane-memory strength/decay),
// wood & teal surround palette accents, sponsor banners, and a named rival skip with
// distinct tactics and hand-drawn portrait attributes.

import { RULES, STORAGE_KEY } from './config.js';

export const CAMPAIGN_RINKS = [
  {
    index: 0,
    id: 'st-andrews',
    name: 'St. Andrews Frost Barn',
    shortName: 'ST. ANDREWS',
    city: 'Fife, Scotland',
    tagline: 'Crisp pebble · Honest swing',
    ice: {
      pebbleFriction: 1.03,
      curlStrength: 0.94,
      laneMemoryStrength: 0.96,
      laneDecay: 0.85,
    },
    palette: {
      surround: '#0b2c34',
      wood: '#885328',
      bannerA: '#b8322a',
      bannerB: '#d6a026',
      iceTint: '#f4f0e3',
    },
    sponsors: ['FIFE GRANITE CO.', 'ST. ANDREWS BROOMS', 'NORTH SEA PEBBLE'],
    rival: {
      name: 'Callum MacLeod',
      title: 'Club Veteran',
      aggression: 0.35,
      drawWeight: 0.65,
      sweepingSkill: 0.60,
      laneExploit: 0.45,
      precisionNoise: 0.022,
      portrait: { coat: '#b58417', toque: '#244b5a', scarf: '#e8d8b0', hair: '#b8b2a6', skin: '#e8c2a0', beard: true, glasses: false },
      calls: {
        draw: 'Callum calls: gentle draw behind the guard',
        takeout: 'Callum calls: nose hit, clear the scarlet',
        guard: 'Callum calls: centre guard, pave the road',
        lane: 'Callum calls: ride that glossy ribbon to the button',
        freeze: 'Callum calls: tick and freeze tight on the four-foot',
      },
    },
  },
  {
    index: 1,
    id: 'winnipeg',
    name: 'Red River Curling Hall',
    shortName: 'RED RIVER',
    city: 'Winnipeg, Canada',
    tagline: 'Keen prairie frost · Deep curl',
    ice: {
      pebbleFriction: 0.96,
      curlStrength: 1.08,
      laneMemoryStrength: 1.02,
      laneDecay: 0.86,
    },
    palette: {
      surround: '#0a2d3a',
      wood: '#7d4a23',
      bannerA: '#1d5d9b',
      bannerB: '#d69d24',
      iceTint: '#f2f0e6',
    },
    sponsors: ['PRAIRIE ICE WORKS', 'MANITOBA HACKS', 'WINNIPEG SWEEPERS'],
    rival: {
      name: 'Marta Lindqvist',
      title: 'Prairie Tactician',
      aggression: 0.56,
      drawWeight: 0.72,
      sweepingSkill: 0.70,
      laneExploit: 0.68,
      precisionNoise: 0.018,
      portrait: { coat: '#d49a1a', toque: '#8c2222', scarf: '#f5ead0', hair: '#e0bd6c', skin: '#f1cfb2', beard: false, glasses: true },
      calls: {
        draw: 'Marta calls: draw through the gold ribbon to the pin',
        takeout: 'Marta calls: ride your lane, peel the guard',
        guard: 'Marta calls: corner guard, open the outside road',
        lane: 'Marta calls: hijack the scarlet lane — extra carry!',
        freeze: 'Marta calls: dead-weight freeze on shot rock',
      },
    },
  },
  {
    index: 2,
    id: 'sapporo',
    name: 'Sapporo Snowline Arena',
    shortName: 'SAPPORO',
    city: 'Hokkaido, Japan',
    tagline: 'Glass-smooth glide · Vivid lanes',
    ice: {
      pebbleFriction: 0.92,
      curlStrength: 1.02,
      laneMemoryStrength: 1.12,
      laneDecay: 0.89,
    },
    palette: {
      surround: '#0e303b',
      wood: '#945f31',
      bannerA: '#c2342c',
      bannerB: '#28788a',
      iceTint: '#f0f2ea',
    },
    sponsors: ['HOKKAIDO ICE LAB', 'SAPPORO STONE', 'NORTHERN GLIDE'],
    rival: {
      name: 'Kenji Takahashi',
      title: 'Draw Specialist',
      aggression: 0.40,
      drawWeight: 0.86,
      sweepingSkill: 0.78,
      laneExploit: 0.74,
      precisionNoise: 0.016,
      portrait: { coat: '#cc9118', toque: '#1e3848', scarf: '#d9483b', hair: '#1d1e22', skin: '#ecc7a4', beard: false, glasses: true },
      calls: {
        draw: 'Kenji calls: feather weight draw, kiss the button',
        takeout: 'Kenji calls: controlled hit and roll to cover',
        guard: 'Kenji calls: polish a clean avenue for hammer',
        lane: 'Kenji calls: glide straight down the remembered track',
        freeze: 'Kenji calls: soft freeze right on the nose',
      },
    },
  },
  {
    index: 3,
    id: 'glasgow',
    name: 'Clydebank Timber Rink',
    shortName: 'CLYDEBANK',
    city: 'Glasgow, Scotland',
    tagline: 'Heavy pebble · Biting edges',
    ice: {
      pebbleFriction: 1.07,
      curlStrength: 1.14,
      laneMemoryStrength: 1.04,
      laneDecay: 0.86,
    },
    palette: {
      surround: '#0d2930',
      wood: '#74421d',
      bannerA: '#b8322a',
      bannerB: '#20638f',
      iceTint: '#f5efe0',
    },
    sponsors: ['AILSA CRAIG QUARRY', 'CLYDE CURLING', 'HIGHLAND TIMBER'],
    rival: {
      name: 'Tamsin Reid',
      title: 'Heavy Hitter',
      aggression: 0.78,
      drawWeight: 0.66,
      sweepingSkill: 0.72,
      laneExploit: 0.62,
      precisionNoise: 0.015,
      portrait: { coat: '#c88c14', toque: '#184b44', scarf: '#f4c85b', hair: '#a94324', skin: '#f2ccb0', beard: false, glasses: false },
      calls: {
        draw: 'Tamsin calls: punch it into the four-foot',
        takeout: 'Tamsin calls: peel weight! Clear the whole front',
        guard: 'Tamsin calls: tight guard, dare them to hit it',
        lane: 'Tamsin calls: rocket down the polished lane!',
        freeze: 'Tamsin calls: bump and freeze inside the red',
      },
    },
  },
  {
    index: 4,
    id: 'oslo',
    name: 'Oslo Fjord Curling Club',
    shortName: 'OSLO FJORD',
    city: 'Oslo, Norway',
    tagline: 'Mirror frost · Strong lane memory',
    ice: {
      pebbleFriction: 0.94,
      curlStrength: 1.06,
      laneMemoryStrength: 1.16,
      laneDecay: 0.90,
    },
    palette: {
      surround: '#092d38',
      wood: '#8f5a2c',
      bannerA: '#c4322d',
      bannerB: '#1d5c96',
      iceTint: '#f2f1e7',
    },
    sponsors: ['FJORD ICE CRAFT', 'NORDIC SWEEP CO.', 'OSLO WINTER HALL'],
    rival: {
      name: 'Freja Solberg',
      title: 'Lane Architect',
      aggression: 0.58,
      drawWeight: 0.82,
      sweepingSkill: 0.85,
      laneExploit: 0.88,
      precisionNoise: 0.013,
      portrait: { coat: '#dea21e', toque: '#1a4c6e', scarf: '#e84848', hair: '#f0d27a', skin: '#f5d4bc', beard: false, glasses: false },
      calls: {
        draw: 'Freja calls: thread the polished highway to four-foot',
        takeout: 'Freja calls: ride your lane, blast the shot rock',
        guard: 'Freja calls: brush hard — lay down a gold highway',
        lane: 'Freja calls: borrow the scarlet road, steal the button!',
        freeze: 'Freja calls: slide down the glaze and freeze dead',
      },
    },
  },
  {
    index: 5,
    id: 'zurich',
    name: 'Engadin Alpine Sheet',
    shortName: 'ENGADIN',
    city: 'St. Moritz, Switzerland',
    tagline: 'Thin alpine air · High speed carry',
    ice: {
      pebbleFriction: 0.89,
      curlStrength: 0.98,
      laneMemoryStrength: 1.10,
      laneDecay: 0.88,
    },
    palette: {
      surround: '#0c323c',
      wood: '#9a6332',
      bannerA: '#c92e2e',
      bannerB: '#e3b334',
      iceTint: '#f6f3e8',
    },
    sponsors: ['ALPINE GRANITE', 'ENGADIN CLUB 1898', 'HELVETIA ICE'],
    rival: {
      name: 'Bram Vermeer',
      title: 'Precision Engineer',
      aggression: 0.62,
      drawWeight: 0.84,
      sweepingSkill: 0.80,
      laneExploit: 0.78,
      precisionNoise: 0.012,
      portrait: { coat: '#d19419', toque: '#2b4738', scarf: '#f2e8cf', hair: '#6b492b', skin: '#e8c19f', beard: true, glasses: true },
      calls: {
        draw: 'Bram calls: measured draw, stop on the tee line',
        takeout: 'Bram calls: angle raise takeout across the rings',
        guard: 'Bram calls: build a clean lane outside the wing',
        lane: 'Bram calls: calculate the carry — ride the glaze',
        freeze: 'Bram calls: millimeter freeze on the back button',
      },
    },
  },
  {
    index: 6,
    id: 'montreal',
    name: 'St. Laurent Pavilion',
    shortName: 'ST. LAURENT',
    city: 'Montreal, Canada',
    tagline: 'Lively boards · Swingy late break',
    ice: {
      pebbleFriction: 0.98,
      curlStrength: 1.18,
      laneMemoryStrength: 1.08,
      laneDecay: 0.87,
    },
    palette: {
      surround: '#0b2a36',
      wood: '#854e24',
      bannerA: '#1f5b9c',
      bannerB: '#c9332b',
      iceTint: '#f3efe2',
    },
    sponsors: ['FLEUR-DE-ICE', 'MONTREAL GRANITE', 'ROYAL CLUB 1807'],
    rival: {
      name: 'Hector Vallée',
      title: 'Curl Master',
      aggression: 0.66,
      drawWeight: 0.78,
      sweepingSkill: 0.82,
      laneExploit: 0.76,
      precisionNoise: 0.011,
      portrait: { coat: '#c98e14', toque: '#7d1e24', scarf: '#255c8a', hair: '#3b2b22', skin: '#e3b896', beard: true, glasses: false },
      calls: {
        draw: 'Hector calls: big swing around the centre guard',
        takeout: 'Hector calls: hard hit, send them to the boards',
        guard: 'Hector calls: high guard, set the trap',
        lane: 'Hector calls: hold it straight in the lane, then break!',
        freeze: 'Hector calls: wrap right around and freeze',
      },
    },
  },
  {
    index: 7,
    id: 'seoul',
    name: 'Gangneung Ice Oval',
    shortName: 'GANGNEUNG',
    city: 'Gangwon, South Korea',
    tagline: 'Championship gloss · Razor ridges',
    ice: {
      pebbleFriction: 0.91,
      curlStrength: 1.10,
      laneMemoryStrength: 1.20,
      laneDecay: 0.91,
    },
    palette: {
      surround: '#0a2d3a',
      wood: '#8d592d',
      bannerA: '#2062a8',
      bannerB: '#d13434',
      iceTint: '#eff2eb',
    },
    sponsors: ['EAST SEA ICE', 'GANGNEUNG RINK', 'GOLD HANDLE CO.'],
    rival: {
      name: 'Gideon Park',
      title: 'Tempo Sweeper',
      aggression: 0.70,
      drawWeight: 0.85,
      sweepingSkill: 0.92,
      laneExploit: 0.86,
      precisionNoise: 0.010,
      portrait: { coat: '#dfa21c', toque: '#18344c', scarf: '#f4e9d2', hair: '#1c1d21', skin: '#ebc7a2', beard: false, glasses: false },
      calls: {
        draw: 'Gideon calls: sweep hard — stretch the draw to the pin',
        takeout: 'Gideon calls: blazing takeout right down the groove',
        guard: 'Gideon calls: carve a permanent lane for End 8',
        lane: 'Gideon calls: ride the lane all the way home!',
        freeze: 'Gideon calls: soft touch, freeze to the scarlet',
      },
    },
  },
  {
    index: 8,
    id: 'karlstad',
    name: 'Värmland Ice Cathedral',
    shortName: 'KARLSTAD',
    city: 'Karlstad, Sweden',
    tagline: 'Deep memory · Unforgiving edges',
    ice: {
      pebbleFriction: 0.93,
      curlStrength: 1.12,
      laneMemoryStrength: 1.22,
      laneDecay: 0.92,
    },
    palette: {
      surround: '#0b2f38',
      wood: '#945d2a',
      bannerA: '#1c5ea8',
      bannerB: '#e3b224',
      iceTint: '#f4f1e4',
    },
    sponsors: ['VÄRMLAND BROOMS', 'SVENSK ISHALL', 'CROWN CURLING'],
    rival: {
      name: 'Ingrid Halvorsen',
      title: 'Ice Whisperer',
      aggression: 0.60,
      drawWeight: 0.90,
      sweepingSkill: 0.88,
      laneExploit: 0.92,
      precisionNoise: 0.009,
      portrait: { coat: '#e0a61e', toque: '#1b508a', scarf: '#f7d454', hair: '#e8cf82', skin: '#f5d4bc', beard: false, glasses: true },
      calls: {
        draw: 'Ingrid calls: whisper weight down the remembered track',
        takeout: 'Ingrid calls: surgical hit-and-roll behind cover',
        guard: 'Ingrid calls: paint a golden corridor to the button',
        lane: 'Ingrid calls: use their own lane against them!',
        freeze: 'Ingrid calls: kiss the edge and freeze solid',
      },
    },
  },
  {
    index: 9,
    id: 'kyiv',
    name: 'Carpathian Frost Hall',
    shortName: 'CARPATHIAN',
    city: 'Lviv, Ukraine',
    tagline: 'Brisk cold sheet · Fierce takeouts',
    ice: {
      pebbleFriction: 0.95,
      curlStrength: 1.15,
      laneMemoryStrength: 1.16,
      laneDecay: 0.90,
    },
    palette: {
      surround: '#0c2934',
      wood: '#7c4821',
      bannerA: '#2063a8',
      bannerB: '#e3b424',
      iceTint: '#f1f0e5',
    },
    sponsors: ['CARPATHIAN STONE', 'FROSTLINE CLUB', 'GOLDEN WHEAT RINK'],
    rival: {
      name: 'Nadia Kovalenko',
      title: 'Double-Peel Ace',
      aggression: 0.84,
      drawWeight: 0.84,
      sweepingSkill: 0.86,
      laneExploit: 0.84,
      precisionNoise: 0.008,
      portrait: { coat: '#d99a16', toque: '#20558c', scarf: '#f5ce47', hair: '#4a2c1c', skin: '#f2ccb2', beard: false, glasses: false },
      calls: {
        draw: 'Nadia calls: bury it behind the double guard',
        takeout: 'Nadia calls: full peel — clear every scarlet rock!',
        guard: 'Nadia calls: tight shield with a fast track behind',
        lane: 'Nadia calls: fire straight through the glazed ribbon',
        freeze: 'Nadia calls: lock onto shot rock, force the single',
      },
    },
  },
  {
    index: 10,
    id: 'porto',
    name: 'Atlantic Ice Rotunda',
    shortName: 'ATLANTIC',
    city: 'Halifax, Canada',
    tagline: 'Maritime humidity · Heavy late hook',
    ice: {
      pebbleFriction: 1.01,
      curlStrength: 1.24,
      laneMemoryStrength: 1.18,
      laneDecay: 0.91,
    },
    palette: {
      surround: '#092c33',
      wood: '#875126',
      bannerA: '#b8322a',
      bannerB: '#257c7a',
      iceTint: '#f4f0e2',
    },
    sponsors: ['HALIFAX HARBOUR ICE', 'MARITIME PEBBLE', 'NORTH ATLANTIC'],
    rival: {
      name: 'Soraia Mendes',
      title: 'Edge-Kick Strategist',
      aggression: 0.72,
      drawWeight: 0.88,
      sweepingSkill: 0.90,
      laneExploit: 0.94,
      precisionNoise: 0.007,
      portrait: { coat: '#e0a019', toque: '#8c2222', scarf: '#e8e0cc', hair: '#241a16', skin: '#d8a680', beard: false, glasses: false },
      calls: {
        draw: 'Soraia calls: clip the ridge and hook onto the pin',
        takeout: 'Soraia calls: double takeout off the inside lane',
        guard: 'Soraia calls: split the sheet with a gleaming lane',
        lane: 'Soraia calls: ride the lane, kick off the frost edge!',
        freeze: 'Soraia calls: dead stop right on the button lip',
      },
    },
  },
  {
    index: 11,
    id: 'inverness',
    name: 'Inverness Grand Ice Hall',
    shortName: 'INVERNESS GRAND',
    city: 'Inverness, Scotland',
    tagline: 'Championship Finals · Eternal Ice Memory',
    ice: {
      pebbleFriction: 0.90,
      curlStrength: 1.16,
      laneMemoryStrength: 1.26,
      laneDecay: 0.94,
    },
    palette: {
      surround: '#08252f',
      wood: '#965c29',
      bannerA: '#c92e2e',
      bannerB: '#e6b429',
      iceTint: '#f5f2e4',
    },
    sponsors: ['INVERNESS GRAND', 'HIGHLAND CHAMPIONSHIP', 'THE ICE REMEMBERS'],
    rival: {
      name: 'Alistair Drummond',
      title: 'Grandmaster Skip',
      aggression: 0.74,
      drawWeight: 0.94,
      sweepingSkill: 0.95,
      laneExploit: 0.96,
      precisionNoise: 0.005,
      portrait: { coat: '#e3a81e', toque: '#701818', scarf: '#f5e4b8', hair: '#d2cec4', skin: '#ecc3a2', beard: true, glasses: true },
      calls: {
        draw: 'Alistair calls: championship draw — pin-high on the button',
        takeout: 'Alistair calls: ruthless hit-and-stay for two',
        guard: 'Alistair calls: seal the button, pave the final road',
        lane: 'Alistair calls: every brushstroke comes due — ride the lane!',
        freeze: 'Alistair calls: granite-on-granite freeze for the title',
      },
    },
  },
];

export function getRinkByIndex(idx) {
  const safe = Math.max(0, Math.min(CAMPAIGN_RINKS.length - 1, idx | 0));
  return CAMPAIGN_RINKS[safe];
}

export function defaultCampaignSave() {
  return {
    currentRinkIndex: 0,
    unlockedRinks: 1,
    winsByRink: new Array(RULES.campaignRinks).fill(0),
    lossesByRink: new Array(RULES.campaignRinks).fill(0),
    bestMarginByRink: new Array(RULES.campaignRinks).fill(null),
    totalEndsPlayed: 0,
    totalLanesRemembered: 0,
    muted: false,
  };
}

export function loadCampaignSave() {
  const base = defaultCampaignSave();
  try {
    if (typeof window === 'undefined' || !window.localStorage) return base;
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return base;
    return {
      currentRinkIndex: Math.max(0, Math.min(RULES.campaignRinks - 1, Number(parsed.currentRinkIndex) || 0)),
      unlockedRinks: Math.max(1, Math.min(RULES.campaignRinks, Number(parsed.unlockedRinks) || 1)),
      winsByRink: Array.isArray(parsed.winsByRink) && parsed.winsByRink.length === RULES.campaignRinks
        ? parsed.winsByRink.map((n) => Number(n) || 0)
        : base.winsByRink,
      lossesByRink: Array.isArray(parsed.lossesByRink) && parsed.lossesByRink.length === RULES.campaignRinks
        ? parsed.lossesByRink.map((n) => Number(n) || 0)
        : base.lossesByRink,
      bestMarginByRink: Array.isArray(parsed.bestMarginByRink) && parsed.bestMarginByRink.length === RULES.campaignRinks
        ? parsed.bestMarginByRink
        : base.bestMarginByRink,
      totalEndsPlayed: Number(parsed.totalEndsPlayed) || 0,
      totalLanesRemembered: Number(parsed.totalLanesRemembered) || 0,
      muted: Boolean(parsed.muted),
    };
  } catch {
    return base;
  }
}

export function persistCampaignSave(save) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage errors in private or sandboxed browser modes.
  }
}

export function recordMatchResult(save, rinkIndex, playerScore, rivalScore, endsPlayed, lanesPainted) {
  const idx = Math.max(0, Math.min(RULES.campaignRinks - 1, rinkIndex));
  const won = playerScore > rivalScore;
  const margin = playerScore - rivalScore;
  if (won) {
    save.winsByRink[idx] += 1;
    if (idx + 2 > save.unlockedRinks) {
      save.unlockedRinks = Math.min(RULES.campaignRinks, idx + 2);
    }
  } else {
    save.lossesByRink[idx] += 1;
  }
  const prevBest = save.bestMarginByRink[idx];
  if (prevBest === null || margin > prevBest) {
    save.bestMarginByRink[idx] = margin;
  }
  save.totalEndsPlayed += endsPlayed;
  save.totalLanesRemembered += lanesPainted;
  persistCampaignSave(save);
  return save;
}
