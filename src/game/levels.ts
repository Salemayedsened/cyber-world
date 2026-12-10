import { StageTheme, WaveEntry } from './types';

export const ARENA_WIDTH = 1280;
export const ARENA_HEIGHT = 720;
export const GROUND_Y = 648;

export const STAGE_THEMES: StageTheme[] = [
  {
    id: 1,
    name: 'Skyway Transit',
    skyTop: '#060A15',
    skyBottom: '#0E1930',
    farCityColor: '#0A1224',
    midCityColor: '#111C35',
    accentColor: '#22D3EE',
    secondaryAccent: '#F43F5E',
    gridColor: 'rgba(34, 211, 238, 0.08)',
    platforms: [
      { id: 'ground', x: 0, y: GROUND_Y, w: ARENA_WIDTH, h: 72, oneWay: false },
      { id: 'left-low', x: 96, y: 516, w: 230, h: 16, oneWay: true },
      { id: 'right-low', x: 954, y: 516, w: 230, h: 16, oneWay: true },
      { id: 'center-mid', x: 465, y: 424, w: 350, h: 16, oneWay: true },
      { id: 'left-high', x: 185, y: 296, w: 220, h: 16, oneWay: true },
      { id: 'right-high', x: 875, y: 296, w: 220, h: 16, oneWay: true },
      { id: 'apex', x: 540, y: 204, w: 200, h: 16, oneWay: true },
    ],
  },
  {
    id: 2,
    name: 'Reactor Overpass',
    skyTop: '#080914',
    skyBottom: '#1B132D',
    farCityColor: '#120E24',
    midCityColor: '#1B1736',
    accentColor: '#38BDF8',
    secondaryAccent: '#F59E0B',
    gridColor: 'rgba(245, 158, 11, 0.07)',
    platforms: [
      { id: 'ground', x: 0, y: GROUND_Y, w: ARENA_WIDTH, h: 72, oneWay: false },
      { id: 'center-low', x: 490, y: 526, w: 300, h: 16, oneWay: true },
      { id: 'left-mid', x: 110, y: 430, w: 260, h: 16, oneWay: true },
      { id: 'right-mid', x: 910, y: 430, w: 260, h: 16, oneWay: true },
      { id: 'mid-bridge-l', x: 375, y: 314, w: 185, h: 16, oneWay: true },
      { id: 'mid-bridge-r', x: 720, y: 314, w: 185, h: 16, oneWay: true },
      { id: 'top-center', x: 520, y: 210, w: 240, h: 16, oneWay: true },
    ],
  },
  {
    id: 3,
    name: 'Spire Relay Core',
    skyTop: '#050C12',
    skyBottom: '#0D2129',
    farCityColor: '#09181F',
    midCityColor: '#0F2630',
    accentColor: '#34D399',
    secondaryAccent: '#FB7185',
    gridColor: 'rgba(52, 211, 153, 0.08)',
    platforms: [
      { id: 'ground', x: 0, y: GROUND_Y, w: ARENA_WIDTH, h: 72, oneWay: false },
      { id: 'left-step', x: 130, y: 530, w: 210, h: 16, oneWay: true },
      { id: 'right-step', x: 940, y: 530, w: 210, h: 16, oneWay: true },
      { id: 'center-low', x: 440, y: 460, w: 400, h: 16, oneWay: true },
      { id: 'left-wing', x: 95, y: 332, w: 245, h: 16, oneWay: true },
      { id: 'right-wing', x: 940, y: 332, w: 245, h: 16, oneWay: true },
      { id: 'core-deck', x: 495, y: 240, w: 290, h: 16, oneWay: true },
    ],
  },
];

export function getStageForWave(wave: number): StageTheme {
  const sectorIdx = Math.floor((wave - 1) / 3) % STAGE_THEMES.length;
  return STAGE_THEMES[sectorIdx];
}

export function isBossWave(wave: number): boolean {
  return wave >= 3 && wave % 3 === 0;
}

export function generateWaveQueue(wave: number): WaveEntry[] {
  const entries: WaveEntry[] = [];
  const bossWave = isBossWave(wave);

  const droneCount = bossWave
    ? 3 + Math.min(6, Math.floor(wave * 0.7))
    : 4 + Math.min(12, Math.floor(wave * 1.4));

  const turretCount =
    wave === 1
      ? 1
      : bossWave
      ? 2 + Math.min(3, Math.floor(wave / 3))
      : 2 + Math.min(5, Math.floor(wave * 0.65));

  let delayCursor = 0.25;

  // Interleave drones and turrets in crisp paced sub-waves
  const totalStandard = droneCount + turretCount;
  let dronesLeft = droneCount;
  let turretsLeft = turretCount;

  for (let i = 0; i < totalStandard; i++) {
    const pickTurret =
      turretsLeft > 0 && (dronesLeft === 0 || i % 3 === 2);

    if (pickTurret) {
      entries.push({ kind: 'turret', delay: delayCursor });
      turretsLeft--;
    } else if (dronesLeft > 0) {
      entries.push({ kind: 'drone', delay: delayCursor });
      dronesLeft--;
    }

    const pace = Math.max(0.42, 1.05 - wave * 0.055);
    delayCursor += i % 3 === 2 ? pace * 1.45 : pace * 0.75;
  }

  if (bossWave) {
    entries.push({
      kind: 'boss',
      delay: Math.min(2.2, delayCursor * 0.45),
    });
  }

  // Sort by delay ascending so spawning engine can pop cleanly
  entries.sort((a, b) => a.delay - b.delay);
  return entries;
}
