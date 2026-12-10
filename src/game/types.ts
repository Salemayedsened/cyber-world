export type GameState =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'WAVE_CLEAR'
  | 'GAME_OVER';

export type EnemyKind = 'drone' | 'turret' | 'boss';

export type EnemyAIState =
  | 'spawning'
  | 'seek'
  | 'telegraph'
  | 'attack'
  | 'recover';

export type PickupKind = 'health' | 'shield';

export interface Vec2 {
  x: number;
  y: number;
}

export interface Platform {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  oneWay: boolean;
  accent?: string;
}

export interface Player {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  aimAngle: number;
  onGround: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  jumpsRemaining: number;
  maxJumps: number;
  dropThroughTimer: number;

  // Combat & vitality
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;

  // Abilities & cooldowns
  dashTimer: number;
  dashCooldown: number;
  dashMaxCooldown: number;
  dashDirX: number;
  dashDirY: number;

  invulnTimer: number;
  hurtFlashTimer: number;

  fireCooldown: number;
  shockwaveCooldown: number;
  shockwaveMaxCooldown: number;
  shockwaveChargeVisual: number;

  // Animation helpers
  runCycle: number;
  squashX: number;
  squashY: number;
  scarfNodes: Vec2[];
}

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  facing: 1 | -1;
  aiState: EnemyAIState;
  stateTimer: number;
  stateDuration: number;
  spawnTimer: number;
  hitFlashTimer: number;
  targetX: number;
  targetY: number;
  aimAngle: number;
  attackPattern: number;
  bobPhase: number;
  scoreValue: number;
  anchorPlatformId?: string;
}

export interface Projectile {
  id: number;
  owner: 'player' | 'enemy';
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  life: number;
  maxLife: number;
  color: string;
  pierce?: number;
}

export interface Pickup {
  id: number;
  kind: PickupKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  bobPhase: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  drag: number;
  glow?: boolean;
}

export interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
  lineWidth: number;
}

export interface Afterimage {
  x: number;
  y: number;
  w: number;
  h: number;
  facing: 1 | -1;
  alpha: number;
  color: string;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jumpPressed: boolean;
  jumpHeld: boolean;
  dashPressed: boolean;
  shootHeld: boolean;
  shootPressed: boolean;
  shockwavePressed: boolean;
  mouseActive: boolean;
  mouseWorldX: number;
  mouseWorldY: number;
}

export interface StageTheme {
  id: number;
  name: string;
  skyTop: string;
  skyBottom: string;
  farCityColor: string;
  midCityColor: string;
  accentColor: string;
  secondaryAccent: string;
  gridColor: string;
  platforms: Platform[];
}

export interface WaveEntry {
  kind: EnemyKind;
  delay: number;
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  dashCooldown: number;
  dashMaxCooldown: number;
  shockwaveCooldown: number;
  shockwaveMaxCooldown: number;
  score: number;
  highScore: number;
  combo: number;
  comboTimer: number;
  comboMaxTimer: number;
  multiplier: number;
  wave: number;
  sectorName: string;
  enemiesRemaining: number;
  bossName: string | null;
  bossHp: number;
  bossMaxHp: number;
  waveKills: number;
  totalKills: number;
  waveDamageTaken: number;
  isBossWave: boolean;
}
