export type GameScreenState =
  | 'TITLE'
  | 'PLAYING'
  | 'PAUSED'
  | 'WORKSHOP'
  | 'GAME_OVER'
  | 'VICTORY';

export type ZoneId = 'kitchen' | 'garage' | 'garden' | 'underground';

export type RobotChassisId = 'bolt' | 'aegis' | 'volt';

export type WeaponId = 'blaster' | 'scatter' | 'railgun';

export type EnemyKind =
  | 'roach'
  | 'turret'
  | 'crusher'
  | 'boss_kitchen'
  | 'boss_garage'
  | 'boss_garden'
  | 'boss_underground';

export type ResourceKind = 'scrap' | 'battery' | 'tech';

export interface UpgradeLevels {
  chassis: number; // 0..4
  thrusters: number; // 0..4
  amplifier: number; // 0..4
  magnet: number; // 0..4
  empNova: number; // 0..3 (0 = locked, 1+ = unlocked & stronger)
}

export interface Resources {
  scrap: number;
  battery: number;
  tech: number;
}

export interface RobotChassisSpec {
  id: RobotChassisId;
  name: string;
  role: string;
  description: string;
  accentHex: string;
  baseHp: number;
  baseSpeed: number;
  damageMult: number;
  cost: Resources;
}

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  description: string;
  damage: number;
  fireRate: number;
  projectileSpeed: number;
  pellets: number;
  spread: number;
  color: string;
  cost: Resources;
}

export interface MissionDef {
  id: string;
  title: string;
  description: string;
  zone: ZoneId;
  reward: Resources;
}

export interface ZoneInfo {
  id: ZoneId;
  name: string;
  subtitle: string;
  spawnPos: [number, number, number];
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  dashCooldown: number;
  dashMaxCooldown: number;
  empCooldown: number;
  empMaxCooldown: number;
  empUnlocked: boolean;
  zone: ZoneId;
  zoneName: string;
  unlockedZones: ZoneId[];
  resources: Resources;
  activeChassis: RobotChassisId;
  unlockedChassis: RobotChassisId[];
  activeWeapon: WeaponId;
  unlockedWeapons: WeaponId[];
  upgrades: UpgradeLevels;
  missionIndex: number;
  missionTitle: string;
  missionDescription: string;
  missionProgressText: string;
  defeatedBosses: EnemyKind[];
  secretsFound: string[];
  totalSecrets: number;
  enemiesDefeated: number;
  bossBar: {
    name: string;
    hp: number;
    maxHp: number;
    zone: ZoneId;
  } | null;
  interactPrompt: string | null;
  bannerMessage: string | null;
  pointerLocked: boolean;
}

export const CHASSIS_SPECS: Record<RobotChassisId, RobotChassisSpec> = {
  bolt: {
    id: 'bolt',
    name: 'MK-I Bolt',
    role: 'Agile Scout',
    description: 'Balanced frame built for climbing counters and agile dodging.',
    accentHex: '#22d3ee',
    baseHp: 100,
    baseSpeed: 10.5,
    damageMult: 1.0,
    cost: { scrap: 0, battery: 0, tech: 0 },
  },
  aegis: {
    id: 'aegis',
    name: 'MK-II Aegis',
    role: 'Armored Heavy',
    description: 'Reinforced plating (+50 base HP) and +15% weapon output.',
    accentHex: '#f59e0b',
    baseHp: 150,
    baseSpeed: 9.6,
    damageMult: 1.15,
    cost: { scrap: 18, battery: 8, tech: 3 },
  },
  volt: {
    id: 'volt',
    name: 'MK-III Volt',
    role: 'Hyper Striker',
    description: 'Lightweight carbon frame (+22% speed) and +25% weapon output.',
    accentHex: '#34d399',
    baseHp: 115,
    baseSpeed: 12.8,
    damageMult: 1.25,
    cost: { scrap: 22, battery: 10, tech: 5 },
  },
};

export const WEAPON_SPECS: Record<WeaponId, WeaponSpec> = {
  blaster: {
    id: 'blaster',
    name: 'Pulse Blaster',
    description: 'Reliable rapid-fire micro plasma bolts.',
    damage: 18,
    fireRate: 0.16,
    projectileSpeed: 42,
    pellets: 1,
    spread: 0.02,
    color: '#22d3ee',
    cost: { scrap: 0, battery: 0, tech: 0 },
  },
  scatter: {
    id: 'scatter',
    name: 'Scatter Cannon',
    description: 'Fires 4 plasma shards in a wide close-quarters burst.',
    damage: 13,
    fireRate: 0.42,
    projectileSpeed: 36,
    pellets: 4,
    spread: 0.14,
    color: '#fb923c',
    cost: { scrap: 12, battery: 5, tech: 1 },
  },
  railgun: {
    id: 'railgun',
    name: 'Arc Railgun',
    description: 'High-velocity piercing bolt engineered for heavy bosses.',
    damage: 54,
    fireRate: 0.52,
    projectileSpeed: 64,
    pellets: 1,
    spread: 0.005,
    color: '#a855f7',
    cost: { scrap: 18, battery: 8, tech: 3 },
  },
};

export const ZONE_INFOS: Record<ZoneId, ZoneInfo> = {
  kitchen: {
    id: 'kitchen',
    name: 'Giant Kitchen Counter',
    subtitle: 'Towering toaster, ceramic mug, and glowing stove hazards',
    spawnPos: [0, 0.05, 10],
  },
  garage: {
    id: 'garage',
    name: 'Garage Workbench',
    subtitle: 'Enormous red toolbox, paint cans, and heavy loader territory',
    spawnPos: [48, 0.05, 4],
  },
  garden: {
    id: 'garden',
    name: 'Backyard Garden Patio',
    subtitle: 'Giant flowerpots, watering can, and towering grass blades',
    spawnPos: [-48, 0.05, 4],
  },
  underground: {
    id: 'underground',
    name: 'Hidden Pipe Network',
    subtitle: 'Secret subterranean plumbing beneath the sink and patio drains',
    spawnPos: [0, -16, 8],
  },
};
