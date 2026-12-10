import { soundEngine } from './audio';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  GROUND_Y,
  generateWaveQueue,
  getStageForWave,
  isBossWave,
} from './levels';
import {
  Afterimage,
  Enemy,
  EnemyKind,
  FloatingText,
  GameState,
  HudSnapshot,
  InputState,
  Particle,
  Pickup,
  PickupKind,
  Platform,
  Player,
  Projectile,
  ShockwaveRing,
  StageTheme,
  WaveEntry,
} from './types';

const HIGH_SCORE_KEY = 'ndv_high_score_v1';

const GRAVITY = 1780;
const PLAYER_MOVE_SPEED = 420;
const PLAYER_GROUND_ACCEL = 3200;
const PLAYER_AIR_ACCEL = 2200;
const PLAYER_GROUND_FRICTION = 2800;
const PLAYER_AIR_FRICTION = 700;
const JUMP_VELOCITY = -690;
const DOUBLE_JUMP_VELOCITY = -630;
const DASH_SPEED = 940;
const DASH_DURATION = 0.16;
const DASH_COOLDOWN = 1.05;
const SHOCKWAVE_COOLDOWN = 4.5;
const SHOCKWAVE_RADIUS = 270;
const FIRE_INTERVAL = 0.115;

export class GameEngine {
  public gameState: GameState = 'TITLE_MENU';
  public stage: StageTheme = getStageForWave(1);
  public player: Player;
  public enemies: Enemy[] = [];
  public projectiles: Projectile[] = [];
  public pickups: Pickup[] = [];
  public particles: Particle[] = [];
  public shockwaves: ShockwaveRing[] = [];
  public afterimages: Afterimage[] = [];
  public floatingTexts: FloatingText[] = [];

  public wave = 1;
  public score = 0;
  public highScore = 0;
  public combo = 0;
  public comboTimer = 0;
  public readonly comboMaxTimer = 3.6;

  public waveKills = 0;
  public totalKills = 0;
  public waveDamageTaken = 0;

  public waveElapsed = 0;
  private waveQueue: WaveEntry[] = [];
  private nextEntityId = 1;

  public hitstopTimer = 0;
  public shakeTrauma = 0;
  public shakeOffsetX = 0;
  public shakeOffsetY = 0;
  public worldTime = 0;
  public lastMouseMoveTime = -10;

  // Background ambient traffic streaks for parallax life
  public bgTraffic: {
    x: number;
    y: number;
    speed: number;
    len: number;
    color: string;
    layer: number;
  }[] = [];

  private onStateChange?: (state: GameState) => void;

  constructor(onStateChange?: (state: GameState) => void) {
    this.onStateChange = onStateChange;
    this.highScore = this.loadHighScore();
    this.player = this.createPlayer();
    this.initBackgroundTraffic();
  }

  private loadHighScore(): number {
    try {
      const saved = localStorage.getItem(HIGH_SCORE_KEY);
      return saved ? Math.max(0, parseInt(saved, 10) || 0) : 0;
    } catch {
      return 0;
    }
  }

  private saveHighScore(val: number): void {
    try {
      localStorage.setItem(HIGH_SCORE_KEY, String(val));
    } catch {
      // Ignore storage errors
    }
  }

  private initBackgroundTraffic(): void {
    this.bgTraffic = [];
    for (let i = 0; i < 18; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      const layer = i % 3;
      this.bgTraffic.push({
        x: Math.random() * ARENA_WIDTH,
        y: 120 + Math.random() * 380,
        speed: dir * (70 + layer * 55 + Math.random() * 60),
        len: 28 + layer * 18 + Math.random() * 24,
        color:
          i % 3 === 0
            ? 'rgba(34, 211, 238, 0.45)'
            : i % 3 === 1
            ? 'rgba(244, 63, 94, 0.4)'
            : 'rgba(250, 204, 21, 0.35)',
        layer,
      });
    }
  }

  private createPlayer(): Player {
    const startX = ARENA_WIDTH * 0.5 - 15;
    const startY = GROUND_Y - 46;
    const scarfNodes = Array.from({ length: 6 }, (_, i) => ({
      x: startX - i * 6,
      y: startY + 12,
    }));

    return {
      x: startX,
      y: startY,
      w: 30,
      h: 46,
      vx: 0,
      vy: 0,
      facing: 1,
      aimAngle: 0,
      onGround: true,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      jumpsRemaining: 2,
      maxJumps: 2,
      dropThroughTimer: 0,
      hp: 100,
      maxHp: 100,
      shield: 25,
      maxShield: 60,
      dashTimer: 0,
      dashCooldown: 0,
      dashMaxCooldown: DASH_COOLDOWN,
      dashDirX: 1,
      dashDirY: 0,
      invulnTimer: 0,
      hurtFlashTimer: 0,
      fireCooldown: 0,
      shockwaveCooldown: 0,
      shockwaveMaxCooldown: SHOCKWAVE_COOLDOWN,
      shockwaveChargeVisual: 0,
      runCycle: 0,
      squashX: 1,
      squashY: 1,
      scarfNodes,
    };
  }

  public setState(next: GameState): void {
    this.gameState = next;
    this.onStateChange?.(next);
  }

  public startNewGame(): void {
    soundEngine.unlock();
    this.wave = 1;
    this.score = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.totalKills = 0;
    this.player = this.createPlayer();
    this.startWave(1);
    this.setState('PLAYING');
  }

  public startNextWave(): void {
    soundEngine.unlock();
    this.wave += 1;
    // Slight heal between waves to reward progression
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + 20);
    this.player.dashCooldown = 0;
    this.player.shockwaveCooldown = 0;
    this.player.invulnTimer = 0.6;
    this.startWave(this.wave);
    this.setState('PLAYING');
  }

  private startWave(waveNum: number): void {
    this.stage = getStageForWave(waveNum);
    this.enemies = [];
    this.projectiles = [];
    this.pickups = [];
    this.shockwaves = [];
    this.afterimages = [];
    this.floatingTexts = [];
    this.waveElapsed = 0;
    this.waveKills = 0;
    this.waveDamageTaken = 0;
    this.waveQueue = generateWaveQueue(waveNum);

    // Ensure player is safely positioned on ground or valid platform if sector changed
    if (waveNum > 1) {
      this.player.x = ARENA_WIDTH * 0.5 - this.player.w * 0.5;
      this.player.y = GROUND_Y - this.player.h;
      this.player.vx = 0;
      this.player.vy = 0;
      this.player.onGround = true;
    }

    this.addFloatingText(
      ARENA_WIDTH * 0.5,
      200,
      isBossWave(waveNum) ? `WAVE ${waveNum} · DREADNOUGHT` : `WAVE ${waveNum}`,
      this.stage.accentColor,
      1.35
    );
  }

  public getMultiplier(): number {
    if (this.combo <= 1) return 1;
    return Math.min(8, 1 + Math.floor(this.combo / 3));
  }

  public getHudSnapshot(): HudSnapshot {
    const boss = this.enemies.find((e) => e.kind === 'boss') ?? null;
    return {
      hp: Math.ceil(this.player.hp),
      maxHp: this.player.maxHp,
      shield: Math.ceil(this.player.shield),
      maxShield: this.player.maxShield,
      dashCooldown: Math.max(0, this.player.dashCooldown),
      dashMaxCooldown: this.player.dashMaxCooldown,
      shockwaveCooldown: Math.max(0, this.player.shockwaveCooldown),
      shockwaveMaxCooldown: this.player.shockwaveMaxCooldown,
      score: this.score,
      highScore: this.highScore,
      combo: this.combo,
      comboTimer: this.comboTimer,
      comboMaxTimer: this.comboMaxTimer,
      multiplier: this.getMultiplier(),
      wave: this.wave,
      sectorName: this.stage.name,
      enemiesRemaining: this.enemies.length + this.waveQueue.length,
      bossName: boss ? 'Vanguard Dreadnought' : null,
      bossHp: boss ? Math.max(0, Math.ceil(boss.hp)) : 0,
      bossMaxHp: boss ? boss.maxHp : 0,
      waveKills: this.waveKills,
      totalKills: this.totalKills,
      waveDamageTaken: this.waveDamageTaken,
      isBossWave: isBossWave(this.wave),
    };
  }

  public update(rawDt: number, input: InputState): void {
    const dt = Math.min(rawDt, 0.05);
    this.worldTime += dt;

    // Update ambient background traffic even on title/pause
    for (const streak of this.bgTraffic) {
      streak.x += streak.speed * dt;
      if (streak.speed > 0 && streak.x - streak.len > ARENA_WIDTH + 120) {
        streak.x = -120;
      } else if (streak.speed < 0 && streak.x + streak.len < -120) {
        streak.x = ARENA_WIDTH + 120;
      }
    }

    if (this.gameState !== 'PLAYING') {
      // Gently decay shake and particles on overlays
      this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 2.5);
      this.updateShakeOffsets();
      this.updateParticles(dt * 0.5);
      return;
    }

    // Hitstop freeze frame for crunchy impact
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.updateShakeOffsets();
      return;
    }

    this.waveElapsed += dt;
    this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 2.4);
    this.updateShakeOffsets();

    // Combo decay
    if (this.combo > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 0;
        this.comboTimer = 0;
      }
    }

    this.processWaveSpawns();
    this.updatePlayer(dt, input);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updatePickups(dt);
    this.updateParticles(dt);
    this.updateShockwaves(dt);
    this.updateAfterimages(dt);
    this.updateFloatingTexts(dt);

    // Check wave completion
    if (
      this.waveQueue.length === 0 &&
      this.enemies.length === 0 &&
      this.player.hp > 0
    ) {
      const waveBonus = 250 * this.wave + (this.waveDamageTaken === 0 ? 300 : 0);
      this.addScore(waveBonus, false);
      soundEngine.playWaveClear();
      this.setState('WAVE_CLEAR');
    }
  }

  private updateShakeOffsets(): void {
    const shakeMag = this.shakeTrauma * this.shakeTrauma * 16;
    this.shakeOffsetX = (Math.random() * 2 - 1) * shakeMag;
    this.shakeOffsetY = (Math.random() * 2 - 1) * shakeMag;
  }

  private addTrauma(amount: number): void {
    this.shakeTrauma = Math.min(1, this.shakeTrauma + amount);
  }

  private addScore(points: number, useMultiplier = true): void {
    const mult = useMultiplier ? this.getMultiplier() : 1;
    this.score += points * mult;
    if (this.score > this.highScore) {
      this.highScore = this.score;
      this.saveHighScore(this.highScore);
    }
  }

  private processWaveSpawns(): void {
    while (
      this.waveQueue.length > 0 &&
      this.waveQueue[0].delay <= this.waveElapsed
    ) {
      const next = this.waveQueue.shift()!;
      this.spawnEnemy(next.kind);
    }
  }

  private spawnEnemy(kind: EnemyKind): void {
    const id = this.nextEntityId++;
    const scaleFactor = 1 + (this.wave - 1) * 0.1;

    if (kind === 'boss') {
      const hp = Math.round(480 + this.wave * 95);
      const x = ARENA_WIDTH * 0.5 - 42;
      const y = 110;
      this.enemies.push({
        id,
        kind: 'boss',
        x,
        y,
        w: 84,
        h: 74,
        vx: 0,
        vy: 0,
        hp,
        maxHp: hp,
        facing: -1,
        aiState: 'spawning',
        stateTimer: 0.9,
        stateDuration: 0.9,
        spawnTimer: 0.9,
        hitFlashTimer: 0,
        targetX: ARENA_WIDTH * 0.5,
        targetY: 180,
        aimAngle: Math.PI / 2,
        attackPattern: 0,
        bobPhase: 0,
        scoreValue: 1200,
      });
      this.addTrauma(0.35);
      return;
    }

    if (kind === 'turret') {
      const elevated = this.stage.platforms.filter((p) => p.oneWay);
      const plat = elevated[Math.floor(Math.random() * elevated.length)];
      const x = plat
        ? plat.x + 30 + Math.random() * Math.max(10, plat.w - 100)
        : 200 + Math.random() * (ARENA_WIDTH - 400);
      const y = plat ? plat.y - 46 : 360;
      const hp = Math.round(52 * scaleFactor);
      this.enemies.push({
        id,
        kind: 'turret',
        x,
        y,
        w: 40,
        h: 36,
        vx: 0,
        vy: 0,
        hp,
        maxHp: hp,
        facing: x > ARENA_WIDTH * 0.5 ? -1 : 1,
        aiState: 'spawning',
        stateTimer: 0.65,
        stateDuration: 0.65,
        spawnTimer: 0.65,
        hitFlashTimer: 0,
        targetX: x,
        targetY: y,
        aimAngle: 0,
        attackPattern: 0,
        bobPhase: Math.random() * Math.PI * 2,
        scoreValue: 160,
        anchorPlatformId: plat?.id,
      });
      return;
    }

    // Fast melee drone spawns along upper flanks
    const fromLeft = Math.random() < 0.5;
    const x = fromLeft ? 70 + Math.random() * 180 : ARENA_WIDTH - 250 + Math.random() * 180;
    const y = 110 + Math.random() * 230;
    const hp = Math.round(32 * scaleFactor);
    this.enemies.push({
      id,
      kind: 'drone',
      x,
      y,
      w: 34,
      h: 28,
      vx: 0,
      vy: 0,
      hp,
      maxHp: hp,
      facing: fromLeft ? 1 : -1,
      aiState: 'spawning',
      stateTimer: 0.55,
      stateDuration: 0.55,
      spawnTimer: 0.55,
      hitFlashTimer: 0,
      targetX: x,
      targetY: y,
      aimAngle: 0,
      attackPattern: 0,
      bobPhase: Math.random() * Math.PI * 2,
      scoreValue: 110,
    });
  }

  private updatePlayer(dt: number, input: InputState): void {
    const p = this.player;

    // Decay timers
    p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
    p.dropThroughTimer = Math.max(0, p.dropThroughTimer - dt);
    p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.hurtFlashTimer = Math.max(0, p.hurtFlashTimer - dt);
    p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    p.shockwaveCooldown = Math.max(0, p.shockwaveCooldown - dt);
    p.shockwaveChargeVisual = Math.max(0, p.shockwaveChargeVisual - dt * 3);

    // Squash & stretch recovery
    p.squashX += (1 - p.squashX) * Math.min(1, dt * 14);
    p.squashY += (1 - p.squashY) * Math.min(1, dt * 14);

    if (input.jumpPressed) {
      p.jumpBufferTimer = 0.12;
    }

    const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (moveDir !== 0 && p.dashTimer <= 0) {
      p.facing = moveDir > 0 ? 1 : -1;
    }

    // Trigger Dash (i-frames)
    if (input.dashPressed && p.dashCooldown <= 0 && p.dashTimer <= 0) {
      p.dashTimer = DASH_DURATION;
      p.dashCooldown = p.dashMaxCooldown;
      p.invulnTimer = Math.max(p.invulnTimer, 0.25);
      p.dashDirX = moveDir !== 0 ? moveDir : p.facing;
      p.dashDirY = input.up ? -0.35 : input.down && !p.onGround ? 0.35 : 0;
      const len = Math.hypot(p.dashDirX, p.dashDirY) || 1;
      p.dashDirX /= len;
      p.dashDirY /= len;
      p.vx = p.dashDirX * DASH_SPEED;
      p.vy = p.dashDirY * DASH_SPEED;
      p.squashX = 1.35;
      p.squashY = 0.72;
      soundEngine.playDash();
      this.spawnBurst(
        p.x + p.w * 0.5,
        p.y + p.h * 0.5,
        10,
        '#22D3EE',
        220,
        0.28
      );
    }

    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      p.vx = p.dashDirX * DASH_SPEED;
      p.vy = p.dashDirY * DASH_SPEED;
      if (Math.random() < 0.75) {
        this.afterimages.push({
          x: p.x,
          y: p.y,
          w: p.w,
          h: p.h,
          facing: p.facing,
          alpha: 0.65,
          color: '#22D3EE',
        });
      }
    } else {
      // Horizontal acceleration & friction
      const accel = p.onGround ? PLAYER_GROUND_ACCEL : PLAYER_AIR_ACCEL;
      const friction = p.onGround ? PLAYER_GROUND_FRICTION : PLAYER_AIR_FRICTION;

      if (moveDir !== 0) {
        p.vx += moveDir * accel * dt;
        if (Math.abs(p.vx) > PLAYER_MOVE_SPEED) {
          p.vx = Math.sign(p.vx) * PLAYER_MOVE_SPEED;
        }
      } else {
        const drop = friction * dt;
        if (Math.abs(p.vx) <= drop) p.vx = 0;
        else p.vx -= Math.sign(p.vx) * drop;
      }

      // Drop through one-way platforms with S / Down
      if (input.down && p.onGround) {
        const standingPlat = this.findSupportingPlatform(p);
        if (standingPlat && standingPlat.oneWay) {
          p.dropThroughTimer = 0.2;
          p.onGround = false;
          p.y += 4;
        }
      }

      // Jump & Double Jump
      if (p.jumpBufferTimer > 0) {
        if (p.onGround || p.coyoteTimer > 0) {
          p.vy = JUMP_VELOCITY;
          p.onGround = false;
          p.coyoteTimer = 0;
          p.jumpBufferTimer = 0;
          p.jumpsRemaining = p.maxJumps - 1;
          p.squashX = 0.78;
          p.squashY = 1.28;
          soundEngine.playJump(false);
          this.spawnBurst(p.x + p.w * 0.5, p.y + p.h, 7, '#38BDF8', 140, 0.25);
        } else if (p.jumpsRemaining > 0) {
          p.vy = DOUBLE_JUMP_VELOCITY;
          p.jumpsRemaining -= 1;
          p.jumpBufferTimer = 0;
          p.squashX = 0.75;
          p.squashY = 1.3;
          soundEngine.playJump(true);
          this.spawnBurst(p.x + p.w * 0.5, p.y + p.h, 11, '#22D3EE', 180, 0.3);
        }
      }

      // Variable jump height when releasing jump early
      if (!input.jumpHeld && p.vy < -260) {
        p.vy += GRAVITY * 1.45 * dt;
      }

      // Apply gravity
      p.vy = Math.min(1080, p.vy + GRAVITY * dt);
    }

    // Move & Collide X
    p.x += p.vx * dt;
    if (p.x < 12) {
      p.x = 12;
      p.vx = 0;
    } else if (p.x + p.w > ARENA_WIDTH - 12) {
      p.x = ARENA_WIDTH - 12 - p.w;
      p.vx = 0;
    }

    // Move & Collide Y
    const prevBottom = p.y + p.h;
    const wasOnGround = p.onGround;
    p.y += p.vy * dt;
    p.onGround = false;

    for (const plat of this.stage.platforms) {
      if (p.x + p.w <= plat.x + 2 || p.x >= plat.x + plat.w - 2) continue;

      if (plat.oneWay) {
        if (
          p.dropThroughTimer <= 0 &&
          p.vy >= 0 &&
          prevBottom <= plat.y + 8 &&
          p.y + p.h >= plat.y
        ) {
          p.y = plat.y - p.h;
          if (!wasOnGround && p.vy > 260) {
            p.squashX = 1.24;
            p.squashY = 0.78;
            this.spawnBurst(p.x + p.w * 0.5, plat.y, 5, '#94A3B8', 90, 0.2);
          }
          p.vy = 0;
          p.onGround = true;
          p.coyoteTimer = 0.1;
          p.jumpsRemaining = p.maxJumps;
        }
      } else {
        // Solid ground
        if (p.vy >= 0 && p.y + p.h >= plat.y) {
          p.y = plat.y - p.h;
          if (!wasOnGround && p.vy > 260) {
            p.squashX = 1.24;
            p.squashY = 0.78;
            this.spawnBurst(p.x + p.w * 0.5, plat.y, 6, '#94A3B8', 110, 0.22);
          }
          p.vy = 0;
          p.onGround = true;
          p.coyoteTimer = 0.1;
          p.jumpsRemaining = p.maxJumps;
        }
      }
    }

    if (p.y < 16) {
      p.y = 16;
      if (p.vy < 0) p.vy = 0;
    }

    // Run cycle animation
    if (p.onGround && Math.abs(p.vx) > 25) {
      p.runCycle += Math.abs(p.vx) * dt * 0.045;
    } else {
      p.runCycle = 0;
    }

    // Update trailing cyber-scarf nodes
    const anchorX = p.x + p.w * 0.5 - p.facing * 5;
    const anchorY = p.y + 13;
    p.scarfNodes[0].x = anchorX;
    p.scarfNodes[0].y = anchorY;
    for (let i = 1; i < p.scarfNodes.length; i++) {
      const prev = p.scarfNodes[i - 1];
      const cur = p.scarfNodes[i];
      cur.x -= p.facing * 65 * dt;
      cur.y += Math.sin(this.worldTime * 14 + i * 0.9) * 28 * dt + 18 * dt;
      const dx = cur.x - prev.x;
      const dy = cur.y - prev.y;
      const dist = Math.hypot(dx, dy) || 1;
      const maxLen = 7;
      if (dist > maxLen) {
        cur.x = prev.x + (dx / dist) * maxLen;
        cur.y = prev.y + (dy / dist) * maxLen;
      }
    }

    // Aiming: mouse cursor if used recently or shooting with mouse, else facing direction
    const px = p.x + p.w * 0.5;
    const py = p.y + p.h * 0.44;
    if (input.mouseActive && this.worldTime - this.lastMouseMoveTime < 5) {
      p.aimAngle = Math.atan2(input.mouseWorldY - py, input.mouseWorldX - px);
      if (Math.abs(input.mouseWorldX - px) > 8) {
        p.facing = input.mouseWorldX >= px ? 1 : -1;
      }
    } else {
      let aimY = 0;
      if (input.up && !input.left && !input.right) {
        p.aimAngle = -Math.PI / 2;
      } else {
        if (input.up) aimY = -0.45;
        p.aimAngle = Math.atan2(aimY, p.facing);
      }
    }

    // Rapid Energy Blaster
    if ((input.shootHeld || input.shootPressed) && p.fireCooldown <= 0) {
      this.firePlayerBlaster(px, py, p.aimAngle);
      p.fireCooldown = FIRE_INTERVAL;
    }

    // Charged Shockwave
    if (input.shockwavePressed && p.shockwaveCooldown <= 0) {
      this.triggerShockwave(px, py);
      p.shockwaveCooldown = p.shockwaveMaxCooldown;
      p.shockwaveChargeVisual = 1;
    }
  }

  private findSupportingPlatform(p: Player): Platform | null {
    for (const plat of this.stage.platforms) {
      if (
        p.x + p.w > plat.x + 2 &&
        p.x < plat.x + plat.w - 2 &&
        Math.abs(p.y + p.h - plat.y) <= 4
      ) {
        return plat;
      }
    }
    return null;
  }

  private firePlayerBlaster(ox: number, oy: number, angle: number): void {
    const speed = 1040;
    const spread = (Math.random() - 0.5) * 0.045;
    const a = angle + spread;
    const muzzleX = ox + Math.cos(a) * 20;
    const muzzleY = oy + Math.sin(a) * 20;

    this.projectiles.push({
      id: this.nextEntityId++,
      owner: 'player',
      x: muzzleX,
      y: muzzleY,
      prevX: ox,
      prevY: oy,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      radius: 5,
      damage: 16,
      life: 0.95,
      maxLife: 0.95,
      color: '#22D3EE',
    });

    soundEngine.playShoot();
    this.spawnBurst(muzzleX, muzzleY, 3, '#67E8F9', 130, 0.12);
  }

  private triggerShockwave(cx: number, cy: number): void {
    soundEngine.playShockwave();
    this.addTrauma(0.55);
    this.hitstopTimer = 0.045;

    this.shockwaves.push({
      x: cx,
      y: cy,
      radius: 22,
      maxRadius: SHOCKWAVE_RADIUS,
      alpha: 1,
      color: '#38BDF8',
      lineWidth: 8,
    });
    this.shockwaves.push({
      x: cx,
      y: cy,
      radius: 10,
      maxRadius: SHOCKWAVE_RADIUS * 0.72,
      alpha: 0.9,
      color: '#F43F5E',
      lineWidth: 4,
    });

    this.spawnBurst(cx, cy, 28, '#38BDF8', 420, 0.42);

    // Vaporize enemy projectiles inside shockwave
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      if (proj.owner !== 'enemy') continue;
      const dist = Math.hypot(proj.x - cx, proj.y - cy);
      if (dist <= SHOCKWAVE_RADIUS) {
        this.spawnBurst(proj.x, proj.y, 5, '#F43F5E', 140, 0.22);
        this.projectiles.splice(i, 1);
      }
    }

    // Damage & knock back enemies inside shockwave
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.aiState === 'spawning') continue;
      const ex = e.x + e.w * 0.5;
      const ey = e.y + e.h * 0.5;
      const dx = ex - cx;
      const dy = ey - cy;
      const dist = Math.hypot(dx, dy);
      if (dist <= SHOCKWAVE_RADIUS + Math.max(e.w, e.h) * 0.4) {
        const push = e.kind === 'boss' ? 220 : 480;
        const nx = dist > 1 ? dx / dist : 1;
        const ny = dist > 1 ? dy / dist : -0.4;
        e.vx = nx * push;
        e.vy = ny * push;
        this.damageEnemy(e, 68, true);
      }
    }
  }

  private updateEnemies(dt: number): void {
    const px = this.player.x + this.player.w * 0.5;
    const py = this.player.y + this.player.h * 0.5;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
      e.bobPhase += dt * 4.5;

      if (e.aiState === 'spawning') {
        e.spawnTimer -= dt;
        e.stateTimer = e.spawnTimer;
        if (e.spawnTimer <= 0) {
          e.aiState = 'seek';
          e.stateDuration = e.kind === 'turret' ? 1.15 : 1.0;
          e.stateTimer = e.stateDuration;
          this.spawnBurst(
            e.x + e.w * 0.5,
            e.y + e.h * 0.5,
            10,
            '#F43F5E',
            160,
            0.25
          );
        }
        continue;
      }

      const ex = e.x + e.w * 0.5;
      const ey = e.y + e.h * 0.5;
      const dx = px - ex;
      const dy = py - ey;
      const dist = Math.hypot(dx, dy) || 1;
      e.facing = dx >= 0 ? 1 : -1;

      if (e.kind === 'drone') {
        this.updateDroneAI(e, dt, ex, ey, px, py, dx, dy, dist);
      } else if (e.kind === 'turret') {
        this.updateTurretAI(e, dt, ex, ey, dx, dy);
      } else {
        this.updateBossAI(e, dt, ex, ey, px, py, dx, dy, dist);
      }

      // Clamp to arena boundaries
      e.x = Math.max(16, Math.min(ARENA_WIDTH - 16 - e.w, e.x));
      e.y = Math.max(48, Math.min(GROUND_Y - e.h - 4, e.y));

      // Contact damage check with player
      if (
        this.player.invulnTimer <= 0 &&
        this.rectsOverlap(
          this.player.x + 4,
          this.player.y + 4,
          this.player.w - 8,
          this.player.h - 8,
          e.x + 3,
          e.y + 3,
          e.w - 6,
          e.h - 6
        )
      ) {
        const contactDmg = e.kind === 'boss' ? 24 : 15;
        this.damagePlayer(contactDmg, ex);
      }
    }
  }

  private updateDroneAI(
    e: Enemy,
    dt: number,
    ex: number,
    ey: number,
    px: number,
    py: number,
    dx: number,
    dy: number,
    dist: number
  ): void {
    const speedBoost = 1 + Math.min(0.45, this.wave * 0.04);

    if (e.aiState === 'seek') {
      const desiredSpeed = 205 * speedBoost;
      const weave = Math.sin(e.bobPhase) * 65;
      e.vx += ((dx / dist) * desiredSpeed - e.vx) * Math.min(1, dt * 5);
      e.vy += (((dy + weave) / dist) * desiredSpeed - e.vy) * Math.min(1, dt * 5);
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.aimAngle = Math.atan2(dy, dx);

      e.stateTimer -= dt;
      if (dist < 290 && e.stateTimer <= 0.35) {
        e.aiState = 'telegraph';
        e.stateDuration = Math.max(0.34, 0.5 - this.wave * 0.012);
        e.stateTimer = e.stateDuration;
        e.targetX = px;
        e.targetY = py;
        e.aimAngle = Math.atan2(py - ey, px - ex);
        e.vx *= 0.2;
        e.vy *= 0.2;
      }
    } else if (e.aiState === 'telegraph') {
      e.vx *= Math.pow(0.05, dt);
      e.vy *= Math.pow(0.05, dt);
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.aiState = 'attack';
        e.stateDuration = 0.28;
        e.stateTimer = e.stateDuration;
        const lungeSpeed = 590 * speedBoost;
        e.vx = Math.cos(e.aimAngle) * lungeSpeed;
        e.vy = Math.sin(e.aimAngle) * lungeSpeed;
        this.spawnBurst(ex, ey, 6, '#FB7185', 140, 0.18);
      }
    } else if (e.aiState === 'attack') {
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.aiState = 'recover';
        e.stateDuration = 0.46;
        e.stateTimer = e.stateDuration;
      }
    } else {
      // recover
      e.vx *= Math.pow(0.12, dt);
      e.vy *= Math.pow(0.12, dt);
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.aiState = 'seek';
        e.stateDuration = 0.9;
        e.stateTimer = e.stateDuration;
      }
    }
  }

  private updateTurretAI(
    e: Enemy,
    dt: number,
    ex: number,
    ey: number,
    dx: number,
    dy: number
  ): void {
    // Gentle hover stability + knockback decay
    e.vx *= Math.pow(0.08, dt);
    e.vy *= Math.pow(0.08, dt);
    e.x += e.vx * dt;
    e.y += e.vy * dt + Math.sin(e.bobPhase * 0.7) * 14 * dt;

    if (e.aiState === 'seek') {
      e.aimAngle = Math.atan2(dy, dx);
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.aiState = 'telegraph';
        e.stateDuration = Math.max(0.45, 0.68 - this.wave * 0.015);
        e.stateTimer = e.stateDuration;
      }
    } else if (e.aiState === 'telegraph') {
      // Track slower near the end so player can dodge cleanly
      if (e.stateTimer > e.stateDuration * 0.35) {
        e.aimAngle = Math.atan2(dy, dx);
      }
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.aiState = 'attack';
        e.stateDuration = 0.2;
        e.stateTimer = e.stateDuration;
        this.fireEnemyBolt(ex, ey, e.aimAngle, 430 + this.wave * 12, 14);
        if (this.wave >= 4) {
          this.fireEnemyBolt(ex, ey, e.aimAngle - 0.16, 400 + this.wave * 10, 12);
          this.fireEnemyBolt(ex, ey, e.aimAngle + 0.16, 400 + this.wave * 10, 12);
        }
      }
    } else if (e.aiState === 'attack') {
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.aiState = 'recover';
        e.stateDuration = Math.max(0.85, 1.4 - this.wave * 0.04);
        e.stateTimer = e.stateDuration;
      }
    } else {
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.aiState = 'seek';
        e.stateDuration = 0.75;
        e.stateTimer = e.stateDuration;
      }
    }
  }

  private updateBossAI(
    e: Enemy,
    dt: number,
    ex: number,
    ey: number,
    px: number,
    py: number,
    dx: number,
    dy: number,
    dist: number
  ): void {
    if (e.aiState === 'seek') {
      // Hover above and track horizontally
      const desiredY = Math.max(120, Math.min(360, py - 140));
      e.vx += ((dx / dist) * 165 - e.vx) * Math.min(1, dt * 3);
      e.vy += ((desiredY - ey) * 2.2 - e.vy) * Math.min(1, dt * 3);
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.aimAngle = Math.atan2(dy, dx);

      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.attackPattern = (e.attackPattern + 1) % 2;
        e.aiState = 'telegraph';
        e.stateDuration = 0.75;
        e.stateTimer = e.stateDuration;
        e.targetX = px;
        e.targetY = py;
        e.aimAngle = Math.atan2(py - ey, px - ex);
      }
    } else if (e.aiState === 'telegraph') {
      e.vx *= Math.pow(0.05, dt);
      e.vy *= Math.pow(0.05, dt);
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.aiState = 'attack';
        if (e.attackPattern === 0) {
          // Fan plasma barrage
          e.stateDuration = 0.35;
          e.stateTimer = e.stateDuration;
          const count = 6;
          const spread = 1.05;
          for (let k = 0; k < count; k++) {
            const offset = -spread / 2 + (spread / (count - 1)) * k;
            this.fireEnemyBolt(
              ex,
              ey,
              e.aimAngle + offset,
              390 + this.wave * 10,
              16
            );
          }
          this.addTrauma(0.22);
        } else {
          // Overdrive Charge Rush
          e.stateDuration = 0.42;
          e.stateTimer = e.stateDuration;
          const rushSpeed = 640;
          e.vx = Math.cos(e.aimAngle) * rushSpeed;
          e.vy = Math.sin(e.aimAngle) * rushSpeed;
          this.spawnBurst(ex, ey, 16, '#F59E0B', 260, 0.3);
        }
      }
    } else if (e.aiState === 'attack') {
      if (e.attackPattern === 1) {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (Math.random() < 0.65) {
          this.afterimages.push({
            x: e.x,
            y: e.y,
            w: e.w,
            h: e.h,
            facing: e.facing,
            alpha: 0.45,
            color: '#F59E0B',
          });
        }
      }
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.aiState = 'recover';
        e.stateDuration = 0.7;
        e.stateTimer = e.stateDuration;
      }
    } else {
      e.vx *= Math.pow(0.08, dt);
      e.vy *= Math.pow(0.08, dt);
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.aiState = 'seek';
        e.stateDuration = 1.35;
        e.stateTimer = e.stateDuration;
      }
    }
  }

  private fireEnemyBolt(
    ox: number,
    oy: number,
    angle: number,
    speed: number,
    damage: number
  ): void {
    this.projectiles.push({
      id: this.nextEntityId++,
      owner: 'enemy',
      x: ox + Math.cos(angle) * 22,
      y: oy + Math.sin(angle) * 22,
      prevX: ox,
      prevY: oy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: 6,
      damage,
      life: 2.8,
      maxLife: 2.8,
      color: '#F43F5E',
    });
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      proj.prevX = proj.x;
      proj.prevY = proj.y;
      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;
      proj.life -= dt;

      if (
        proj.life <= 0 ||
        proj.x < -40 ||
        proj.x > ARENA_WIDTH + 40 ||
        proj.y < -40 ||
        proj.y > GROUND_Y + 8
      ) {
        if (proj.y >= GROUND_Y) {
          this.spawnBurst(proj.x, GROUND_Y, 4, proj.color, 90, 0.16);
        }
        this.projectiles.splice(i, 1);
        continue;
      }

      if (proj.owner === 'player') {
        let hit = false;
        for (let j = this.enemies.length - 1; j >= 0; j--) {
          const e = this.enemies[j];
          if (e.aiState === 'spawning') continue;
          if (
            this.circleRectOverlap(
              proj.x,
              proj.y,
              proj.radius + 2,
              e.x,
              e.y,
              e.w,
              e.h
            )
          ) {
            this.damageEnemy(e, proj.damage, false);
            this.spawnBurst(proj.x, proj.y, 5, '#67E8F9', 150, 0.18);
            hit = true;
            break;
          }
        }
        if (hit) {
          this.projectiles.splice(i, 1);
        }
      } else {
        // Enemy projectile vs Player
        if (
          this.player.invulnTimer <= 0 &&
          this.circleRectOverlap(
            proj.x,
            proj.y,
            proj.radius,
            this.player.x + 3,
            this.player.y + 3,
            this.player.w - 6,
            this.player.h - 6
          )
        ) {
          this.damagePlayer(proj.damage, proj.x);
          this.spawnBurst(proj.x, proj.y, 8, '#FB7185', 160, 0.22);
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  private damageEnemy(e: Enemy, amount: number, fromShockwave: boolean): void {
    e.hp -= amount;
    e.hitFlashTimer = 0.1;

    if (e.hp <= 0) {
      const idx = this.enemies.indexOf(e);
      if (idx !== -1) this.enemies.splice(idx, 1);

      const ex = e.x + e.w * 0.5;
      const ey = e.y + e.h * 0.5;
      const isBoss = e.kind === 'boss';

      this.combo += 1;
      this.comboTimer = this.comboMaxTimer;
      this.waveKills += 1;
      this.totalKills += 1;

      const mult = this.getMultiplier();
      const gained = e.scoreValue * mult;
      this.addScore(e.scoreValue, true);

      soundEngine.playExplosion(isBoss);
      this.hitstopTimer = Math.max(this.hitstopTimer, isBoss ? 0.075 : 0.03);
      this.addTrauma(isBoss ? 0.65 : 0.22);

      this.spawnBurst(
        ex,
        ey,
        isBoss ? 44 : 18,
        isBoss ? '#F59E0B' : '#FB7185',
        isBoss ? 380 : 240,
        isBoss ? 0.55 : 0.35
      );
      this.spawnBurst(
        ex,
        ey,
        isBoss ? 22 : 8,
        '#FDE047',
        isBoss ? 260 : 170,
        0.28
      );

      this.addFloatingText(
        ex,
        ey - 10,
        mult > 1 ? `+${gained} x${mult}` : `+${gained}`,
        isBoss ? '#FBBF24' : '#38BDF8',
        isBoss ? 1.3 : 1
      );

      this.maybeDropPickup(ex, ey, isBoss);
    } else {
      soundEngine.playHit();
      if (fromShockwave) {
        this.addFloatingText(
          e.x + e.w * 0.5,
          e.y - 6,
          `${amount}`,
          '#67E8F9',
          0.95
        );
      }
    }
  }

  private damagePlayer(amount: number, sourceX: number): void {
    const p = this.player;
    if (p.invulnTimer > 0) return;

    let remaining = amount;
    if (p.shield > 0) {
      const absorbed = Math.min(p.shield, remaining);
      p.shield -= absorbed;
      remaining -= absorbed;
    }

    p.hp = Math.max(0, p.hp - remaining);
    p.invulnTimer = 0.78;
    p.hurtFlashTimer = 0.25;
    this.waveDamageTaken += amount;

    // Halve combo on taking hit
    this.combo = Math.floor(this.combo / 2);

    // Knockback
    const px = p.x + p.w * 0.5;
    const dir = px >= sourceX ? 1 : -1;
    p.vx = dir * 290;
    p.vy = -260;

    soundEngine.playPlayerHurt();
    this.hitstopTimer = 0.05;
    this.addTrauma(0.45);
    this.spawnBurst(px, p.y + p.h * 0.5, 16, '#F43F5E', 240, 0.32);

    if (p.hp <= 0) {
      soundEngine.playGameOver();
      this.spawnBurst(px, p.y + p.h * 0.5, 36, '#22D3EE', 320, 0.5);
      this.setState('GAME_OVER');
    }
  }

  private maybeDropPickup(x: number, y: number, isBoss: boolean): void {
    if (isBoss) {
      this.spawnPickup(x - 24, y, 'health');
      this.spawnPickup(x + 24, y, 'shield');
      return;
    }

    const lowHp = this.player.hp < 45;
    const chance = lowHp ? 0.38 : 0.2;
    if (Math.random() > chance) return;

    const kind: PickupKind =
      lowHp || Math.random() < 0.52 ? 'health' : 'shield';
    this.spawnPickup(x, y, kind);
  }

  private spawnPickup(x: number, y: number, kind: PickupKind): void {
    this.pickups.push({
      id: this.nextEntityId++,
      kind,
      x,
      y,
      vx: (Math.random() - 0.5) * 90,
      vy: -220,
      radius: 12,
      life: 11,
      bobPhase: Math.random() * Math.PI * 2,
    });
  }

  private updatePickups(dt: number): void {
    const px = this.player.x + this.player.w * 0.5;
    const py = this.player.y + this.player.h * 0.5;

    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const item = this.pickups[i];
      item.life -= dt;
      item.bobPhase += dt * 4;
      if (item.life <= 0) {
        this.pickups.splice(i, 1);
        continue;
      }

      item.vy = Math.min(540, item.vy + 780 * dt);
      item.vx *= Math.pow(0.3, dt);
      item.x += item.vx * dt;
      item.y += item.vy * dt;

      // Rest on ground or platforms
      for (const plat of this.stage.platforms) {
        if (
          item.vy >= 0 &&
          item.x >= plat.x &&
          item.x <= plat.x + plat.w &&
          item.y + item.radius >= plat.y &&
          item.y - item.radius <= plat.y + 12
        ) {
          item.y = plat.y - item.radius;
          item.vy = 0;
        }
      }

      // Subtle magnetic pull when close
      const dx = px - item.x;
      const dy = py - item.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 115 && dist > 1) {
        item.x += (dx / dist) * 260 * dt;
        item.y += (dy / dist) * 260 * dt;
      }

      if (dist < item.radius + 22) {
        if (item.kind === 'health') {
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + 25);
          this.addFloatingText(item.x, item.y - 12, '+25 HP', '#34D399', 1.05);
          this.spawnBurst(item.x, item.y, 12, '#34D399', 160, 0.28);
        } else {
          this.player.shield = Math.min(
            this.player.maxShield,
            this.player.shield + 30
          );
          this.player.shockwaveCooldown = Math.max(
            0,
            this.player.shockwaveCooldown - 1.5
          );
          this.addFloatingText(
            item.x,
            item.y - 12,
            '+30 SHIELD',
            '#38BDF8',
            1.05
          );
          this.spawnBurst(item.x, item.y, 12, '#38BDF8', 160, 0.28);
        }
        soundEngine.playPickup(item.kind);
        this.pickups.splice(i, 1);
      }
    }
  }

  private spawnBurst(
    x: number,
    y: number,
    count: number,
    color: string,
    maxSpeed: number,
    maxLife: number
  ): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = maxSpeed * (0.25 + Math.random() * 0.75);
      const life = maxLife * (0.5 + Math.random() * 0.6);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        size: 2 + Math.random() * 3.5,
        color,
        alpha: 1,
        life,
        maxLife: life,
        gravity: 340,
        drag: 0.92,
        glow: true,
      });
    }
  }

  private addFloatingText(
    x: number,
    y: number,
    text: string,
    color: string,
    scale = 1
  ): void {
    this.floatingTexts.push({
      x,
      y,
      vy: -52,
      text,
      color,
      life: 0.95,
      maxLife: 0.95,
      scale,
    });
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.vy += pt.gravity * dt;
      pt.vx *= Math.pow(1 - pt.drag * 0.5, dt * 10);
      pt.vy *= Math.pow(1 - pt.drag * 0.5, dt * 10);
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.alpha = Math.max(0, pt.life / pt.maxLife);
    }
  }

  private updateShockwaves(dt: number): void {
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const ring = this.shockwaves[i];
      ring.radius += (ring.maxRadius - ring.radius) * Math.min(1, dt * 11) + 280 * dt;
      ring.alpha = Math.max(0, 1 - ring.radius / ring.maxRadius);
      if (ring.radius >= ring.maxRadius || ring.alpha <= 0.02) {
        this.shockwaves.splice(i, 1);
      }
    }
  }

  private updateAfterimages(dt: number): void {
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      const img = this.afterimages[i];
      img.alpha -= dt * 3.6;
      if (img.alpha <= 0) {
        this.afterimages.splice(i, 1);
      }
    }
  }

  private updateFloatingTexts(dt: number): void {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      ft.y += ft.vy * dt;
      ft.vy *= Math.pow(0.25, dt);
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
      }
    }
  }

  private rectsOverlap(
    ax: number,
    ay: number,
    aw: number,
    ah: number,
    bx: number,
    by: number,
    bw: number,
    bh: number
  ): boolean {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }

  private circleRectOverlap(
    cx: number,
    cy: number,
    cr: number,
    rx: number,
    ry: number,
    rw: number,
    rh: number
  ): boolean {
    const closestX = Math.max(rx, Math.min(cx, rx + rw));
    const closestY = Math.max(ry, Math.min(cy, ry + rh));
    const dx = cx - closestX;
    const dy = cy - closestY;
    return dx * dx + dy * dy <= cr * cr;
  }
}
