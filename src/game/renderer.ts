import { GameEngine } from './engine';
import { ARENA_HEIGHT, ARENA_WIDTH, GROUND_Y } from './levels';
import { Enemy, InputState, Platform, Player } from './types';

interface BuildingSpec {
  x: number;
  w: number;
  h: number;
  spire: boolean;
  windowsSeed: number;
}

const FAR_BUILDINGS: BuildingSpec[] = [
  { x: -120, w: 130, h: 310, spire: true, windowsSeed: 1 },
  { x: 30, w: 110, h: 240, spire: false, windowsSeed: 2 },
  { x: 160, w: 155, h: 360, spire: true, windowsSeed: 3 },
  { x: 340, w: 120, h: 220, spire: false, windowsSeed: 4 },
  { x: 485, w: 170, h: 390, spire: true, windowsSeed: 5 },
  { x: 685, w: 130, h: 270, spire: false, windowsSeed: 6 },
  { x: 840, w: 165, h: 350, spire: true, windowsSeed: 7 },
  { x: 1030, w: 125, h: 260, spire: false, windowsSeed: 8 },
  { x: 1180, w: 160, h: 330, spire: true, windowsSeed: 9 },
];

const MID_BUILDINGS: BuildingSpec[] = [
  { x: -80, w: 105, h: 205, spire: false, windowsSeed: 11 },
  { x: 75, w: 135, h: 255, spire: true, windowsSeed: 12 },
  { x: 255, w: 115, h: 185, spire: false, windowsSeed: 13 },
  { x: 420, w: 140, h: 275, spire: false, windowsSeed: 14 },
  { x: 615, w: 110, h: 210, spire: true, windowsSeed: 15 },
  { x: 775, w: 150, h: 265, spire: false, windowsSeed: 16 },
  { x: 965, w: 120, h: 195, spire: false, windowsSeed: 17 },
  { x: 1135, w: 145, h: 245, spire: true, windowsSeed: 18 },
];

export interface ViewportTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
}

export function computeViewportTransform(
  viewW: number,
  viewH: number
): ViewportTransform {
  const scale = Math.min(viewW / ARENA_WIDTH, viewH / ARENA_HEIGHT);
  const offsetX = (viewW - ARENA_WIDTH * scale) * 0.5;
  const offsetY = (viewH - ARENA_HEIGHT * scale) * 0.5;
  return { scale, offsetX, offsetY };
}

export function renderGame(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine,
  input: InputState,
  viewW: number,
  viewH: number
): void {
  const vt = computeViewportTransform(viewW, viewH);

  // Full viewport sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, viewH);
  skyGrad.addColorStop(0, engine.stage.skyTop);
  skyGrad.addColorStop(1, engine.stage.skyBottom);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, viewW, viewH);

  ctx.save();
  ctx.translate(
    vt.offsetX + engine.shakeOffsetX * vt.scale,
    vt.offsetY + engine.shakeOffsetY * vt.scale
  );
  ctx.scale(vt.scale, vt.scale);

  // Parallax offset from player position
  const playerCenterNorm =
    (engine.player.x + engine.player.w * 0.5 - ARENA_WIDTH * 0.5) /
    ARENA_WIDTH;

  renderParallaxBackground(ctx, engine, playerCenterNorm);
  renderPlatforms(ctx, engine.stage.platforms, engine.stage.accentColor);
  renderArenaBounds(ctx, engine.stage.accentColor);
  renderPickups(ctx, engine);
  renderShockwaves(ctx, engine);
  renderAfterimages(ctx, engine);
  renderEnemies(ctx, engine);
  renderPlayer(ctx, engine, engine.player);
  renderProjectiles(ctx, engine);
  renderParticles(ctx, engine);
  renderFloatingTexts(ctx, engine);

  if (
    engine.gameState === 'PLAYING' &&
    input.mouseActive &&
    engine.worldTime - engine.lastMouseMoveTime < 5
  ) {
    renderReticle(ctx, input.mouseWorldX, input.mouseWorldY, engine.stage.accentColor);
  }

  ctx.restore();
}

function renderParallaxBackground(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine,
  parallaxNorm: number
): void {
  const { stage, worldTime } = engine;

  // Distant atmospheric moon/reactor disc
  const moonX = ARENA_WIDTH * 0.74 - parallaxNorm * 14;
  const moonY = 148;
  const moonGrad = ctx.createRadialGradient(moonX, moonY, 12, moonX, moonY, 150);
  moonGrad.addColorStop(0, 'rgba(226, 232, 240, 0.14)');
  moonGrad.addColorStop(0.45, 'rgba(34, 211, 238, 0.05)');
  moonGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = moonGrad;
  ctx.beginPath();
  ctx.arc(moonX, moonY, 150, 0, Math.PI * 2);
  ctx.fill();

  // Subtle background stars
  ctx.fillStyle = 'rgba(226, 232, 240, 0.35)';
  for (let i = 0; i < 32; i++) {
    const sx = ((i * 197 + 43) % (ARENA_WIDTH + 160)) - 80 - parallaxNorm * 10;
    const sy = ((i * 89 + 21) % 340) + 20;
    const twinkle = 0.4 + 0.6 * Math.abs(Math.sin(worldTime * 1.4 + i));
    ctx.globalAlpha = twinkle * 0.45;
    ctx.fillRect(sx, sy, i % 3 === 0 ? 2 : 1.5, i % 3 === 0 ? 2 : 1.5);
  }
  ctx.globalAlpha = 1;

  // Layer 1: Far Megastructures
  const farOffset = -parallaxNorm * 28;
  for (const b of FAR_BUILDINGS) {
    const bx = b.x + farOffset;
    const by = GROUND_Y - b.h;
    ctx.fillStyle = stage.farCityColor;
    ctx.fillRect(bx, by, b.w, b.h + 120);
    if (b.spire) {
      ctx.fillRect(bx + b.w * 0.46, by - 46, 6, 46);
      ctx.fillStyle = stage.secondaryAccent;
      ctx.globalAlpha = 0.35 + 0.35 * Math.sin(worldTime * 3 + b.windowsSeed);
      ctx.fillRect(bx + b.w * 0.46 + 1, by - 48, 4, 4);
      ctx.globalAlpha = 1;
    }
  }

  // Background traffic streaks (far/mid)
  for (const t of engine.bgTraffic) {
    const shift = -parallaxNorm * (24 + t.layer * 18);
    ctx.strokeStyle = t.color;
    ctx.lineWidth = 1.5 + t.layer * 0.5;
    ctx.beginPath();
    ctx.moveTo(t.x + shift, t.y);
    ctx.lineTo(t.x + shift - Math.sign(t.speed) * t.len, t.y);
    ctx.stroke();
  }

  // Layer 2: Mid Skyline Towers with sparse window matrices
  const midOffset = -parallaxNorm * 54;
  for (const b of MID_BUILDINGS) {
    const bx = b.x + midOffset;
    const by = GROUND_Y - b.h;
    ctx.fillStyle = stage.midCityColor;
    ctx.fillRect(bx, by, b.w, b.h + 120);

    // Subtle rim top edge
    ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.fillRect(bx, by, b.w, 2);

    // Sparse lit windows
    ctx.fillStyle = stage.accentColor;
    const cols = Math.floor((b.w - 20) / 18);
    const rows = Math.floor((b.h - 30) / 24);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (((r * 7 + c * 13 + b.windowsSeed) % 11) < 3) {
          ctx.globalAlpha = 0.14;
          ctx.fillRect(bx + 12 + c * 18, by + 16 + r * 24, 7, 10);
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  // Atmospheric horizon mist separating background from high-contrast arena
  const mistGrad = ctx.createLinearGradient(0, GROUND_Y - 260, 0, GROUND_Y);
  mistGrad.addColorStop(0, 'rgba(6, 10, 21, 0)');
  mistGrad.addColorStop(1, 'rgba(6, 10, 21, 0.62)');
  ctx.fillStyle = mistGrad;
  ctx.fillRect(-120, GROUND_Y - 260, ARENA_WIDTH + 240, 260);

  // Subtle tactical background grid in arena floor plane
  ctx.strokeStyle = stage.gridColor;
  ctx.lineWidth = 1;
  for (let x = 0; x <= ARENA_WIDTH; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, GROUND_Y);
    ctx.stroke();
  }
}

function renderPlatforms(
  ctx: CanvasRenderingContext2D,
  platforms: Platform[],
  accent: string
): void {
  for (const p of platforms) {
    if (!p.oneWay) {
      // Solid floor deck
      const floorGrad = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
      floorGrad.addColorStop(0, '#131C31');
      floorGrad.addColorStop(1, '#070B14');
      ctx.fillStyle = floorGrad;
      ctx.fillRect(p.x - 160, p.y, p.w + 320, p.h + 120);

      // Glowing top rail
      ctx.fillStyle = accent;
      ctx.fillRect(p.x, p.y, p.w, 3);

      // Floor panel markings
      ctx.fillStyle = 'rgba(148, 163, 184, 0.12)';
      for (let x = 32; x < ARENA_WIDTH; x += 96) {
        ctx.fillRect(x, p.y + 12, 48, 4);
      }
    } else {
      // Elevated one-way neon walkway
      ctx.fillStyle = '#162238';
      ctx.beginPath();
      ctx.roundRect(p.x, p.y, p.w, p.h, 3);
      ctx.fill();

      // Subtle underside tech brace
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fillRect(p.x + 16, p.y + p.h, 8, 7);
      ctx.fillRect(p.x + p.w - 24, p.y + p.h, 8, 7);

      // Crisp high-contrast neon landing strip
      ctx.save();
      ctx.shadowColor = accent;
      ctx.shadowBlur = 10;
      ctx.fillStyle = accent;
      ctx.fillRect(p.x + 2, p.y, p.w - 4, 3);
      ctx.restore();

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(p.x + 0.5, p.y + 0.5, p.w - 1, p.h - 1);
    }
  }
}

function renderArenaBounds(ctx: CanvasRenderingContext2D, accent: string): void {
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.25;
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 10]);
  ctx.beginPath();
  ctx.moveTo(12, 24);
  ctx.lineTo(12, GROUND_Y);
  ctx.moveTo(ARENA_WIDTH - 12, 24);
  ctx.lineTo(ARENA_WIDTH - 12, GROUND_Y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
}

function renderAfterimages(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine
): void {
  for (const img of engine.afterimages) {
    ctx.save();
    ctx.globalAlpha = img.alpha * 0.55;
    ctx.fillStyle = img.color;
    ctx.beginPath();
    ctx.roundRect(img.x, img.y, img.w, img.h, 6);
    ctx.fill();
    ctx.restore();
  }
}

function renderPlayer(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine,
  p: Player
): void {
  if (p.hp <= 0) return;

  // Blink gently during post-hit invulnerability (except during dash)
  if (p.invulnTimer > 0 && p.dashTimer <= 0 && Math.floor(engine.worldTime * 24) % 2 === 0) {
    ctx.globalAlpha = 0.55;
  }

  // Flowing cyber-scarf
  if (p.scarfNodes.length > 1) {
    ctx.save();
    ctx.strokeStyle = p.dashTimer > 0 ? '#67E8F9' : '#F43F5E';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < p.scarfNodes.length - 1; i++) {
      ctx.lineWidth = Math.max(2, 7 - i);
      ctx.beginPath();
      ctx.moveTo(p.scarfNodes[i].x, p.scarfNodes[i].y);
      ctx.lineTo(p.scarfNodes[i + 1].x, p.scarfNodes[i + 1].y);
      ctx.stroke();
    }
    ctx.restore();
  }

  const cx = p.x + p.w * 0.5;
  const bottomY = p.y + p.h;

  ctx.save();
  ctx.translate(cx, bottomY);
  ctx.scale(p.squashX, p.squashY);

  const legSwing = p.onGround ? Math.sin(p.runCycle) * 7 : 4;

  // Legs
  ctx.strokeStyle = p.hurtFlashTimer > 0 ? '#FFFFFF' : '#E2E8F0';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-5, -15);
  ctx.lineTo(-5 + legSwing, -2);
  ctx.moveTo(5, -15);
  ctx.lineTo(5 - legSwing, -2);
  ctx.stroke();

  // Thruster boots highlight
  ctx.fillStyle = '#22D3EE';
  ctx.fillRect(-8 + legSwing, -4, 6, 4);
  ctx.fillRect(2 - legSwing, -4, 6, 4);

  // Torso armor
  ctx.fillStyle = p.hurtFlashTimer > 0 ? '#FDA4AF' : '#0F172A';
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-11, -34, 22, 20, 4);
  ctx.fill();
  ctx.stroke();

  // Chest core
  ctx.fillStyle = '#22D3EE';
  ctx.fillRect(-3, -29, 6, 6);

  // Helmet / Head
  ctx.fillStyle = p.hurtFlashTimer > 0 ? '#FFFFFF' : '#1E293B';
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-10, -46, 20, 14, 5);
  ctx.fill();
  ctx.stroke();

  // High-contrast cyber visor
  ctx.save();
  ctx.shadowColor = '#22D3EE';
  ctx.shadowBlur = 8;
  ctx.fillStyle = '#67E8F9';
  const visorX = p.facing === 1 ? -1 : -8;
  ctx.fillRect(visorX, -42, 9, 5);
  ctx.restore();

  // Blaster Arm rotated toward aimAngle
  ctx.save();
  ctx.translate(0, -26);
  ctx.rotate(p.aimAngle);
  ctx.fillStyle = '#334155';
  ctx.fillRect(2, -3, 18, 6);
  ctx.fillStyle = '#22D3EE';
  ctx.fillRect(15, -2, 7, 4);
  ctx.restore();

  ctx.restore();

  // Shield aura ring if shield active
  if (p.shield > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(
      cx,
      p.y + p.h * 0.5,
      p.w * 0.78,
      p.h * 0.62,
      0,
      0,
      Math.PI * 2
    );
    ctx.stroke();
    ctx.restore();
  }

  ctx.globalAlpha = 1;
}

function renderEnemies(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
  for (const e of engine.enemies) {
    const cx = e.x + e.w * 0.5;
    const cy = e.y + e.h * 0.5;

    if (e.aiState === 'spawning') {
      const progress = 1 - Math.max(0, e.spawnTimer / e.stateDuration);
      ctx.save();
      ctx.strokeStyle = e.kind === 'boss' ? '#F59E0B' : '#F43F5E';
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.4 + progress * 0.6;
      const r = (1 - progress) * 44 + 14;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, 10 * progress + 3, 0, Math.PI * 2);
      ctx.fillStyle = e.kind === 'boss' ? '#FBBF24' : '#FB7185';
      ctx.fill();
      ctx.restore();
      continue;
    }

    // Attack telegraph visuals rendered behind entity
    if (e.aiState === 'telegraph') {
      renderEnemyTelegraph(ctx, e, cx, cy);
    }

    if (e.kind === 'drone') {
      renderDrone(ctx, e, cx, cy);
    } else if (e.kind === 'turret') {
      renderTurret(ctx, e, cx, cy);
    } else {
      renderBoss(ctx, e, cx, cy);
    }

    // Health bar for damaged standard enemies (boss has HUD bar + mini bar)
    if (e.hp < e.maxHp && e.kind !== 'boss') {
      const bw = e.w;
      const bh = 4;
      const bx = e.x;
      const by = e.y - 10;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = '#FB7185';
      ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), bh);
    }
  }
}

function renderEnemyTelegraph(
  ctx: CanvasRenderingContext2D,
  e: Enemy,
  cx: number,
  cy: number
): void {
  const ratio = 1 - Math.max(0, e.stateTimer / e.stateDuration);
  ctx.save();

  if (e.kind === 'drone') {
    // Crimson lock-on laser line + charging warning ring
    ctx.strokeStyle = `rgba(251, 113, 133, ${0.35 + ratio * 0.65})`;
    ctx.lineWidth = 1.5 + ratio * 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(
      cx + Math.cos(e.aimAngle) * 320,
      cy + Math.sin(e.aimAngle) * 320
    );
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 26 - ratio * 12, 0, Math.PI * 2);
    ctx.stroke();
  } else if (e.kind === 'turret') {
    // Narrowing plasma sightline
    ctx.strokeStyle = `rgba(244, 63, 94, ${0.28 + ratio * 0.7})`;
    ctx.lineWidth = Math.max(1, (1 - ratio) * 7);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(
      cx + Math.cos(e.aimAngle) * 780,
      cy + Math.sin(e.aimAngle) * 780
    );
    ctx.stroke();

    ctx.fillStyle = `rgba(253, 224, 71, ${ratio})`;
    ctx.beginPath();
    ctx.arc(
      cx + Math.cos(e.aimAngle) * 20,
      cy + Math.sin(e.aimAngle) * 20,
      4 + ratio * 6,
      0,
      Math.PI * 2
    );
    ctx.fill();
  } else if (e.kind === 'boss') {
    if (e.attackPattern === 0) {
      // Fan barrage cone lines
      ctx.strokeStyle = `rgba(245, 158, 11, ${0.3 + ratio * 0.65})`;
      ctx.lineWidth = 2;
      const count = 6;
      const spread = 1.05;
      for (let k = 0; k < count; k++) {
        const a = e.aimAngle - spread / 2 + (spread / (count - 1)) * k;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * 440, cy + Math.sin(a) * 440);
        ctx.stroke();
      }
    } else {
      // Overdrive rush corridor
      ctx.strokeStyle = `rgba(244, 63, 94, ${0.4 + ratio * 0.6})`;
      ctx.lineWidth = 24 * (1 - ratio * 0.6);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(
        cx + Math.cos(e.aimAngle) * 620,
        cy + Math.sin(e.aimAngle) * 620
      );
      ctx.stroke();
    }
  }

  ctx.restore();
}

function renderDrone(
  ctx: CanvasRenderingContext2D,
  e: Enemy,
  cx: number,
  cy: number
): void {
  ctx.save();
  ctx.translate(cx, cy);

  const flash = e.hitFlashTimer > 0;
  // Angular side blades
  ctx.fillStyle = flash ? '#FFFFFF' : '#1E293B';
  ctx.strokeStyle = e.aiState === 'telegraph' ? '#FDE047' : '#F43F5E';
  ctx.lineWidth = 2;

  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.lineTo(18, -2);
  ctx.lineTo(12, 13);
  ctx.lineTo(-12, 13);
  ctx.lineTo(-18, -2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing crimson eye
  ctx.fillStyle = e.aiState === 'telegraph' ? '#FDE047' : '#FB7185';
  ctx.beginPath();
  ctx.arc(e.facing * 4, 0, 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function renderTurret(
  ctx: CanvasRenderingContext2D,
  e: Enemy,
  cx: number,
  cy: number
): void {
  ctx.save();
  ctx.translate(cx, cy);

  const flash = e.hitFlashTimer > 0;
  // Armored hover chassis
  ctx.fillStyle = flash ? '#FFFFFF' : '#1E293B';
  ctx.strokeStyle = '#FB7185';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-18, -16, 36, 32, 6);
  ctx.fill();
  ctx.stroke();

  // Hover thruster glow underneath
  ctx.fillStyle = 'rgba(244, 63, 94, 0.55)';
  ctx.fillRect(-10, 16, 20, 4);

  // Rotating plasma barrel
  ctx.save();
  ctx.rotate(e.aimAngle);
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, -5, 24, 10);
  ctx.fillStyle = e.aiState === 'telegraph' ? '#FDE047' : '#F43F5E';
  ctx.fillRect(18, -3, 7, 6);
  ctx.restore();

  // Central sensor eye
  ctx.fillStyle = '#F43F5E';
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function renderBoss(
  ctx: CanvasRenderingContext2D,
  e: Enemy,
  cx: number,
  cy: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  const flash = e.hitFlashTimer > 0;

  // Heavy Dreadnought wings
  ctx.fillStyle = flash ? '#FFFFFF' : '#1E293B';
  ctx.strokeStyle = e.aiState === 'telegraph' ? '#FDE047' : '#F59E0B';
  ctx.lineWidth = 2.5;

  ctx.beginPath();
  ctx.moveTo(-42, -18);
  ctx.lineTo(-22, -34);
  ctx.lineTo(22, -34);
  ctx.lineTo(42, -18);
  ctx.lineTo(36, 26);
  ctx.lineTo(14, 36);
  ctx.lineTo(-14, 36);
  ctx.lineTo(-36, 26);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Armor shoulder plates
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(-34, -14, 16, 28);
  ctx.fillRect(18, -14, 16, 28);

  // Reactor core
  ctx.save();
  ctx.shadowColor = '#F59E0B';
  ctx.shadowBlur = 14;
  ctx.fillStyle = e.aiState === 'telegraph' ? '#FEF08A' : '#F59E0B';
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function renderProjectiles(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine
): void {
  for (const proj of engine.projectiles) {
    ctx.save();
    ctx.shadowColor = proj.color;
    ctx.shadowBlur = 10;

    // Motion streak tail
    ctx.strokeStyle = proj.color;
    ctx.lineWidth = proj.radius * 1.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(proj.prevX, proj.prevY);
    ctx.lineTo(proj.x, proj.y);
    ctx.stroke();

    // Bright core
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(proj.x, proj.y, proj.radius * 0.65, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function renderPickups(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine
): void {
  for (const item of engine.pickups) {
    const bobY = item.y + Math.sin(item.bobPhase) * 4;
    const isHealth = item.kind === 'health';
    const color = isHealth ? '#34D399' : '#38BDF8';

    // Fade blink near expiration
    if (item.life < 2.5 && Math.floor(engine.worldTime * 12) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }

    ctx.save();
    ctx.translate(item.x, bobY);
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;

    ctx.fillStyle = '#0F172A';
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, item.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = color;
    if (isHealth) {
      // Cross symbol
      ctx.fillRect(-2, -6, 4, 12);
      ctx.fillRect(-6, -2, 12, 4);
    } else {
      // Diamond / Shield energy core
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(6, 0);
      ctx.lineTo(0, 7);
      ctx.lineTo(-6, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }
}

function renderShockwaves(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine
): void {
  for (const ring of engine.shockwaves) {
    ctx.save();
    ctx.globalAlpha = ring.alpha;
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = ring.lineWidth * ring.alpha + 1;
    ctx.shadowColor = ring.color;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function renderParticles(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine
): void {
  for (const pt of engine.particles) {
    ctx.save();
    ctx.globalAlpha = pt.alpha;
    ctx.fillStyle = pt.color;
    if (pt.glow) {
      ctx.shadowColor = pt.color;
      ctx.shadowBlur = 6;
    }
    ctx.fillRect(
      pt.x - pt.size * 0.5,
      pt.y - pt.size * 0.5,
      pt.size,
      pt.size
    );
    ctx.restore();
  }
}

function renderFloatingTexts(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine
): void {
  for (const ft of engine.floatingTexts) {
    const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `700 ${Math.round(15 * ft.scale)}px "Chakra Petch", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#060913';
    ctx.fillText(ft.text, ft.x + 1.5, ft.y + 1.5);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }
}

function renderReticle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  accent: string
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.75;

  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-14, 0);
  ctx.lineTo(-5, 0);
  ctx.moveTo(5, 0);
  ctx.lineTo(14, 0);
  ctx.moveTo(0, -14);
  ctx.lineTo(0, -5);
  ctx.moveTo(0, 5);
  ctx.lineTo(0, 14);
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(-1.5, -1.5, 3, 3);
  ctx.restore();
}
