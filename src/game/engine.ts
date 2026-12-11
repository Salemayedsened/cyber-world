import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { cyberAudio } from './audio';
import {
  buildCollectibleGroup,
  buildEnemyGroup,
  buildPlayerRobotRig,
  PlayerRig,
} from './models';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import {
  CHASSIS_SPECS,
  EnemyKind,
  GameScreenState,
  HudSnapshot,
  ResourceKind,
  Resources,
  RobotChassisId,
  UpgradeLevels,
  WEAPON_SPECS,
  WeaponId,
  ZONE_INFOS,
  ZoneId,
} from './types';
import {
  BoxCollider,
  buildGiantWorld,
  InteractablePoint,
  WorldData,
} from './worldBuilder';

const SAVE_KEY = 'cw_save_v1';

// Module-scope reusable scratch math objects (zero per-frame GC)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();

interface EnemyEntity {
  id: string;
  kind: EnemyKind;
  zone: ZoneId;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  radius: number;
  height: number;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  isBoss: boolean;
  bossName?: string;
  aiState: 'idle' | 'chase' | 'telegraph' | 'attack' | 'recover';
  stateTimer: number;
  stateDuration: number;
  attackCooldown: number;
  hitFlash: number;
  facingYaw: number;
  group: THREE.Group;
  headPart: THREE.Object3D;
  telegraphRing: THREE.Mesh;
}

interface ProjectileEntity {
  owner: 'player' | 'enemy';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  damage: number;
  life: number;
  radius: number;
  pierce: number;
  mesh: THREE.Mesh;
}

interface PickupEntity {
  id: string;
  kind: ResourceKind;
  amount: number;
  x: number;
  y: number;
  z: number;
  phase: number;
  collected: boolean;
  group: THREE.Group;
}

interface CrateEntity {
  id: string;
  x: number;
  y: number;
  z: number;
  hp: number;
  drop: ResourceKind;
  broken: boolean;
  mesh: THREE.Mesh;
}

interface ParticleEntity {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  mesh: THREE.Mesh;
}

interface SavedProgress {
  resources: Resources;
  activeChassis: RobotChassisId;
  unlockedChassis: RobotChassisId[];
  activeWeapon: WeaponId;
  unlockedWeapons: WeaponId[];
  upgrades: UpgradeLevels;
  missionIndex: number;
  defeatedBosses: EnemyKind[];
  secretsFound: string[];
  unlockedZones: ZoneId[];
  enemiesDefeated: number;
}

export interface CyberInputState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  jumpPressed: boolean;
  dashPressed: boolean;
  empPressed: boolean;
  shootHeld: boolean;
  shootPressed: boolean;
  interactPressed: boolean;
  camLeft: boolean;
  camRight: boolean;
  camUp: boolean;
  camDown: boolean;
}

export class CyberWorldEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private keyLight: THREE.DirectionalLight;
  private textures: ProceduralTextureSet;
  private world: WorldData;
  private isSoftwareGl: boolean;

  public screenState: GameScreenState = 'TITLE';
  private onHudUpdate: (hud: HudSnapshot) => void;
  private onStateChange: (state: GameScreenState) => void;

  // Player Physics & Stats
  private px = 0;
  private py = 0.05;
  private pz = 10;
  private pvx = 0;
  private pvy = 0;
  private pvz = 0;
  private pYaw = Math.PI; // facing -Z toward toaster/arena
  private onGround = true;
  private coyoteTimer = 0;
  private jumpsLeft = 2;
  private dashTimer = 0;
  private dashCooldown = 0;
  private dashDirX = 0;
  private dashDirZ = -1;
  private invulnTimer = 0;
  private fireCooldown = 0;
  private empCooldown = 0;
  private walkCycle = 0;
  private hp = 100;
  private energy = 100;

  // Camera State
  private camYaw = 0;
  private camPitch = 0.36;
  private pointerLocked = false;
  private bannerMessage: string | null = null;
  private bannerTimer = 0;
  private currentZone: ZoneId = 'kitchen';

  // Progression State
  private resources: Resources = { scrap: 0, battery: 0, tech: 0 };
  private activeChassis: RobotChassisId = 'bolt';
  private unlockedChassis: RobotChassisId[] = ['bolt'];
  private activeWeapon: WeaponId = 'blaster';
  private unlockedWeapons: WeaponId[] = ['blaster'];
  private upgrades: UpgradeLevels = {
    chassis: 0,
    thrusters: 0,
    amplifier: 0,
    magnet: 0,
    empNova: 1,
  };
  private missionIndex = 0;
  private defeatedBosses: EnemyKind[] = [];
  private secretsFound: string[] = [];
  private unlockedZones: ZoneId[] = ['kitchen'];
  private enemiesDefeated = 0;

  // Dynamic Scene Entities
  private playerRig!: PlayerRig;
  private enemies: EnemyEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private pickups: PickupEntity[] = [];
  private crates: CrateEntity[] = [];
  private particles: ParticleEntity[] = [];
  private empRings: { mesh: THREE.Mesh; life: number }[] = [];

  // Shared Projectile & Particle Geometries
  private projGeo = new THREE.SphereGeometry(0.18, 10, 10);
  private particleGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
  private crateMat: THREE.MeshStandardMaterial;

  // Loop & Timing
  private frameId = 0;
  private lastFrameMs = 0;
  private elapsed = 0;
  private hudAccum = 0;
  private disposed = false;

  constructor(
    container: HTMLElement,
    onHudUpdate: (hud: HudSnapshot) => void,
    onStateChange: (state: GameScreenState) => void
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onStateChange = onStateChange;

    // 1. Detect software WebGL cleanly
    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    // 2. Initialize Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    // WebGL context safety
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });

    // 3. Scene, Camera & Studio Environment Reflections
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0c1324);
    this.scene.fog = new THREE.FogExp2(0x0c1324, 0.0072);

    this.camera = new THREE.PerspectiveCamera(
      58,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.15,
      240
    );

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // 4. Three-point Lighting Rig
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x334155, 0.9);
    this.scene.add(hemi);

    this.keyLight = new THREE.DirectionalLight(0xfff4e0, 1.85);
    this.keyLight.position.set(16, 28, 18);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 90;
    const d = 26;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.72);
    rimLight.position.set(-20, 14, -22);
    this.scene.add(rimLight);

    // 5. Procedural Textures & Giant World
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.crateMat = new THREE.MeshStandardMaterial({
      map: this.textures.crate,
      roughness: 0.72,
      metalness: 0.15,
    });
    this.world = buildGiantWorld(this.scene, this.textures);

    // 6. Load Save & Spawn Entities
    this.loadSavedProgress();
    this.rebuildPlayerRig();
    this.spawnWorldEntities();
    this.syncGates();
    this.hp = this.getMaxHp();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.pushHud();
    this.lastFrameMs = performance.now();
    this.scheduleNextFrame();
  }

  public getDomElement(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  public hasSavedProgress(): boolean {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw) as Partial<SavedProgress>;
      return (
        (data.missionIndex ?? 0) > 0 ||
        (data.resources?.scrap ?? 0) > 0 ||
        (data.enemiesDefeated ?? 0) > 0
      );
    } catch {
      return false;
    }
  }

  private loadSavedProgress(): void {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const d = JSON.parse(raw) as Partial<SavedProgress>;
      if (d.resources) this.resources = { ...d.resources };
      if (d.activeChassis) this.activeChassis = d.activeChassis;
      if (d.unlockedChassis) this.unlockedChassis = [...d.unlockedChassis];
      if (d.activeWeapon) this.activeWeapon = d.activeWeapon;
      if (d.unlockedWeapons) this.unlockedWeapons = [...d.unlockedWeapons];
      if (d.upgrades) this.upgrades = { ...this.upgrades, ...d.upgrades };
      if (typeof d.missionIndex === 'number') this.missionIndex = d.missionIndex;
      if (d.defeatedBosses) this.defeatedBosses = [...d.defeatedBosses];
      if (d.secretsFound) this.secretsFound = [...d.secretsFound];
      if (d.unlockedZones) this.unlockedZones = [...d.unlockedZones];
      if (typeof d.enemiesDefeated === 'number') {
        this.enemiesDefeated = d.enemiesDefeated;
      }
    } catch {
      // ignore corrupted save
    }
  }

  private saveProgress(): void {
    const payload: SavedProgress = {
      resources: this.resources,
      activeChassis: this.activeChassis,
      unlockedChassis: this.unlockedChassis,
      activeWeapon: this.activeWeapon,
      unlockedWeapons: this.unlockedWeapons,
      upgrades: this.upgrades,
      missionIndex: this.missionIndex,
      defeatedBosses: this.defeatedBosses,
      secretsFound: this.secretsFound,
      unlockedZones: this.unlockedZones,
      enemiesDefeated: this.enemiesDefeated,
    };
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    } catch {
      // ignore
    }
  }

  public resetAllProgress(): void {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      // ignore
    }
    this.resources = { scrap: 0, battery: 0, tech: 0 };
    this.activeChassis = 'bolt';
    this.unlockedChassis = ['bolt'];
    this.activeWeapon = 'blaster';
    this.unlockedWeapons = ['blaster'];
    this.upgrades = {
      chassis: 0,
      thrusters: 0,
      amplifier: 0,
      magnet: 0,
      empNova: 1,
    };
    this.missionIndex = 0;
    this.defeatedBosses = [];
    this.secretsFound = [];
    this.unlockedZones = ['kitchen'];
    this.enemiesDefeated = 0;

    this.clearDynamicEntities();
    this.rebuildPlayerRig();
    this.spawnWorldEntities();
    this.syncGates();
    this.respawnPlayerAtZone('kitchen');
    this.pushHud();
  }

  private clearDynamicEntities(): void {
    for (const e of this.enemies) this.scene.remove(e.group);
    for (const p of this.projectiles) this.scene.remove(p.mesh);
    for (const pk of this.pickups) this.scene.remove(pk.group);
    for (const c of this.crates) this.scene.remove(c.mesh);
    for (const pt of this.particles) this.scene.remove(pt.mesh);
    this.enemies = [];
    this.projectiles = [];
    this.pickups = [];
    this.crates = [];
    this.particles = [];
    for (const inter of this.world.interactables) {
      if (inter.action === 'secret_chest') {
        inter.opened = false;
        if (inter.mesh) inter.mesh.scale.set(1, 1, 1);
      }
    }
  }

  private rebuildPlayerRig(): void {
    if (this.playerRig) {
      this.scene.remove(this.playerRig.root);
    }
    this.playerRig = buildPlayerRobotRig(
      this.activeChassis,
      this.textures.contactShadow
    );
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.scene.add(this.playerRig.root);
  }

  private spawnWorldEntities(): void {
    // Spawn Enemies (skip already defeated bosses)
    for (const bp of this.world.enemySpawns) {
      if (bp.kind.startsWith('boss_') && this.defeatedBosses.includes(bp.kind)) {
        continue;
      }
      this.spawnEnemyFromBlueprint(bp.id, bp.kind, bp.zone, bp.x, bp.y, bp.z);
    }

    // Spawn Pickups
    for (const bp of this.world.pickupSpawns) {
      const g = buildCollectibleGroup(bp.kind);
      g.position.set(bp.x, bp.y, bp.z);
      this.scene.add(g);
      this.pickups.push({
        id: bp.id,
        kind: bp.kind,
        amount: bp.amount,
        x: bp.x,
        y: bp.y,
        z: bp.z,
        phase: Math.random() * Math.PI * 2,
        collected: false,
        group: g,
      });
    }

    // Spawn Destructible Crates
    for (const bp of this.world.crateSpawns) {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(1.3, 1.3, 1.3),
        this.crateMat
      );
      mesh.position.set(bp.x, bp.y + 0.65, bp.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
      this.crates.push({
        id: bp.id,
        x: bp.x,
        y: bp.y,
        z: bp.z,
        hp: 25,
        drop: bp.drop,
        broken: false,
        mesh,
      });
    }

    // Reflect opened secret chests from save
    for (const inter of this.world.interactables) {
      if (
        inter.secretId &&
        this.secretsFound.includes(inter.secretId) &&
        inter.mesh
      ) {
        inter.opened = true;
        inter.mesh.scale.set(1, 0.55, 1);
      }
    }
  }

  private spawnEnemyFromBlueprint(
    id: string,
    kind: EnemyKind,
    zone: ZoneId,
    x: number,
    y: number,
    z: number
  ): void {
    const built = buildEnemyGroup(kind, this.textures.contactShadow);
    built.group.position.set(x, y, z);
    this.scene.add(built.group);

    const isBoss = kind.startsWith('boss_');
    const stats: Record<
      EnemyKind,
      { hp: number; dmg: number; spd: number; r: number; h: number; bossName?: string }
    > = {
      roach: { hp: 46, dmg: 12, spd: 6.2, r: 0.65, h: 0.8 },
      turret: { hp: 72, dmg: 14, spd: 0, r: 0.72, h: 1.4 },
      crusher: { hp: 135, dmg: 22, spd: 4.1, r: 0.95, h: 1.9 },
      boss_kitchen: {
        hp: 360,
        dmg: 22,
        spd: 4.5,
        r: 1.6,
        h: 3.2,
        bossName: 'Pyro-Toast · Kitchen Overlord',
      },
      boss_garage: {
        hp: 520,
        dmg: 28,
        spd: 4.8,
        r: 1.85,
        h: 3.4,
        bossName: 'Torque Rex · Garage Titan',
      },
      boss_garden: {
        hp: 640,
        dmg: 26,
        spd: 6.0,
        r: 1.75,
        h: 3.2,
        bossName: 'Hornet Prime · Garden Sentinel',
      },
      boss_underground: {
        hp: 720,
        dmg: 30,
        spd: 5.5,
        r: 1.9,
        h: 2.6,
        bossName: 'Copperjaw Matriarch · Pipe Lurker',
      },
    };

    const s = stats[kind];
    this.enemies.push({
      id,
      kind,
      zone,
      x,
      y,
      z,
      vx: 0,
      vz: 0,
      radius: s.r,
      height: s.h,
      hp: s.hp,
      maxHp: s.hp,
      damage: s.dmg,
      speed: s.spd,
      isBoss,
      bossName: s.bossName,
      aiState: 'idle',
      stateTimer: 0.5,
      stateDuration: 0.5,
      attackCooldown: 0.8,
      hitFlash: 0,
      facingYaw: 0,
      group: built.group,
      headPart: built.headPart,
      telegraphRing: built.telegraphRing,
    });
  }

  private syncGates(): void {
    for (const gate of this.world.gates) {
      const open = this.defeatedBosses.includes(gate.requiredBoss);
      gate.unlocked = open;
      gate.mesh.visible = !open;
      if (open) {
        gate.collider.minY = 999;
        gate.collider.maxY = 1000;
        if (!this.unlockedZones.includes(gate.unlockZone)) {
          this.unlockedZones.push(gate.unlockZone);
        }
      } else {
        gate.collider.minY = 0;
        gate.collider.maxY = 6;
      }
    }
  }

  public getMaxHp(): number {
    return CHASSIS_SPECS[this.activeChassis].baseHp + this.upgrades.chassis * 25;
  }

  public getMoveSpeed(): number {
    return (
      CHASSIS_SPECS[this.activeChassis].baseSpeed *
      (1 + this.upgrades.thrusters * 0.1)
    );
  }

  public getDamageMultiplier(): number {
    return (
      CHASSIS_SPECS[this.activeChassis].damageMult *
      (1 + this.upgrades.amplifier * 0.2)
    );
  }

  public setScreenState(next: GameScreenState): void {
    this.screenState = next;
    if (next !== 'PLAYING' && document.pointerLockElement) {
      document.exitPointerLock();
    }
    this.onStateChange(next);
    this.pushHud();
  }

  public startGame(fresh = false): void {
    cyberAudio.unlock();
    if (fresh) {
      this.resetAllProgress();
    }
    this.hp = this.getMaxHp();
    this.energy = 100;
    this.setScreenState('PLAYING');
    this.showBanner(
      this.missionIndex === 0
        ? 'Mission: Explore the Kitchen Counter & Collect 8 Scrap'
        : `Welcome back to ${ZONE_INFOS[this.currentZone].name}`
    );
  }

  public respawnPlayerAtZone(zone: ZoneId): void {
    const [sx, sy, sz] = ZONE_INFOS[zone].spawnPos;
    this.px = sx;
    this.py = sy;
    this.pz = sz;
    this.pvx = 0;
    this.pvy = 0;
    this.pvz = 0;
    this.currentZone = zone;
    this.hp = this.getMaxHp();
    this.energy = 100;
    this.invulnTimer = 1.2;
    this.playerRig.root.position.set(this.px, this.py, this.pz);
  }

  public fastTravel(zone: ZoneId): void {
    if (!this.unlockedZones.includes(zone)) return;
    this.respawnPlayerAtZone(zone);
    this.setScreenState('PLAYING');
    this.showBanner(`Fast-Traveled to ${ZONE_INFOS[zone].name}`);
  }

  public setPointerLocked(locked: boolean): void {
    this.pointerLocked = locked;
    this.pushHud();
  }

  public rotateCameraByMouse(dx: number, dy: number): void {
    if (this.screenState !== 'PLAYING') return;
    this.camYaw -= dx * 0.0028;
    this.camPitch = THREE.MathUtils.clamp(
      this.camPitch + dy * 0.0024,
      0.12,
      1.05
    );
  }

  public showBanner(msg: string): void {
    this.bannerMessage = msg;
    this.bannerTimer = 3.6;
    this.pushHud();
  }

  // Crafting & Upgrade Actions
  private canAfford(cost: Resources): boolean {
    return (
      this.resources.scrap >= cost.scrap &&
      this.resources.battery >= cost.battery &&
      this.resources.tech >= cost.tech
    );
  }

  private spendResources(cost: Resources): void {
    this.resources.scrap -= cost.scrap;
    this.resources.battery -= cost.battery;
    this.resources.tech -= cost.tech;
  }

  public craftOrEquipWeapon(id: WeaponId): boolean {
    if (this.unlockedWeapons.includes(id)) {
      this.activeWeapon = id;
      cyberAudio.playCraft();
      this.saveProgress();
      this.pushHud();
      return true;
    }
    const spec = WEAPON_SPECS[id];
    if (!this.canAfford(spec.cost)) return false;
    this.spendResources(spec.cost);
    this.unlockedWeapons.push(id);
    this.activeWeapon = id;
    cyberAudio.playCraft();
    this.saveProgress();
    this.pushHud();
    return true;
  }

  public unlockOrSwitchChassis(id: RobotChassisId): boolean {
    if (this.unlockedChassis.includes(id)) {
      this.activeChassis = id;
      this.rebuildPlayerRig();
      this.hp = Math.min(this.getMaxHp(), this.hp + 30);
      cyberAudio.playCraft();
      this.saveProgress();
      this.pushHud();
      return true;
    }
    const spec = CHASSIS_SPECS[id];
    if (!this.canAfford(spec.cost)) return false;
    this.spendResources(spec.cost);
    this.unlockedChassis.push(id);
    this.activeChassis = id;
    this.rebuildPlayerRig();
    this.hp = this.getMaxHp();
    cyberAudio.playCraft();
    this.saveProgress();
    this.pushHud();
    return true;
  }

  public buyUpgrade(key: keyof UpgradeLevels): boolean {
    const cur = this.upgrades[key];
    const maxLevel = key === 'empNova' ? 3 : 4;
    if (cur >= maxLevel) return false;

    const cost: Resources = {
      scrap: 6 + cur * 6,
      battery: 2 + cur * 2,
      tech: cur >= 2 ? cur - 1 : 0,
    };
    if (!this.canAfford(cost)) return false;

    this.spendResources(cost);
    this.upgrades[key] = cur + 1;
    if (key === 'chassis') {
      this.hp = Math.min(this.getMaxHp(), this.hp + 25);
    }
    cyberAudio.playCraft();
    this.saveProgress();
    this.pushHud();
    return true;
  }

  public handleResize(): void {
    const w = this.container.clientWidth;
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  // Latest input ref provided from React
  public input: CyberInputState = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    jumpPressed: false,
    dashPressed: false,
    empPressed: false,
    shootHeld: false,
    shootPressed: false,
    interactPressed: false,
    camLeft: false,
    camRight: false,
    camUp: false,
    camDown: false,
  };

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min((now - this.lastFrameMs) / 1000, 0.05);
    this.lastFrameMs = now;
    this.elapsed += dt;

    if (this.screenState === 'TITLE') {
      // Gentle scenic turntable orbit around the Giant Kitchen World
      const a = this.elapsed * 0.22;
      _camDesired.set(Math.sin(a) * 20, 10, Math.cos(a) * 20);
      this.camera.position.lerp(_camDesired, 1 - Math.exp(-3 * dt));
      _camTarget.set(-2, 2.5, -4);
      this.camera.lookAt(_camTarget);
    } else if (this.screenState === 'PLAYING') {
      this.updateSimulation(dt);
      this.consumeEdgeInputs();
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  }

  private consumeEdgeInputs(): void {
    this.input.jumpPressed = false;
    this.input.dashPressed = false;
    this.input.empPressed = false;
    this.input.shootPressed = false;
    this.input.interactPressed = false;
  }

  private updateSimulation(dt: number): void {
    // Banner countdown
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.bannerMessage = null;
      }
    }

    // Keyboard camera orbit fallback
    if (this.input.camLeft) this.camYaw += 2.2 * dt;
    if (this.input.camRight) this.camYaw -= 2.2 * dt;
    if (this.input.camUp) {
      this.camPitch = THREE.MathUtils.clamp(this.camPitch - 1.4 * dt, 0.14, 1.05);
    }
    if (this.input.camDown) {
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + 1.4 * dt, 0.14, 1.05);
    }

    this.updatePlayer(dt);
    this.updateZoneTracking();
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updatePickups(dt);
    this.updateParticles(dt);
    this.updateEmpRings(dt);
    this.updateCameraAndLight(dt);

    this.hudAccum += dt;
    if (this.hudAccum >= 0.08) {
      this.hudAccum = 0;
      this.pushHud();
    }
  }

  private updatePlayer(dt: number): void {
    const inp = this.input;

    this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.empCooldown = Math.max(0, this.empCooldown - dt);
    this.energy = Math.min(100, this.energy + (14 + this.upgrades.magnet * 3) * dt);

    // Camera-relative movement direction
    const moveZ = (inp.backward ? 1 : 0) - (inp.forward ? 1 : 0);
    const moveX = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    const sinY = Math.sin(this.camYaw);
    const cosY = Math.cos(this.camYaw);
    let wishX = moveX * cosY + moveZ * sinY;
    let wishZ = -moveX * sinY + moveZ * cosY;
    const wishLen = Math.hypot(wishX, wishZ);
    if (wishLen > 0.001) {
      wishX /= wishLen;
      wishZ /= wishLen;
    }

    // Phase Dash (i-frames)
    if (inp.dashPressed && this.dashCooldown <= 0 && this.dashTimer <= 0) {
      this.dashTimer = 0.18;
      this.dashCooldown = 1.15;
      this.invulnTimer = Math.max(this.invulnTimer, 0.3);
      if (wishLen > 0.001) {
        this.dashDirX = wishX;
        this.dashDirZ = wishZ;
      } else {
        this.dashDirX = -Math.sin(this.camYaw);
        this.dashDirZ = -Math.cos(this.camYaw);
      }
      cyberAudio.playDash();
      this.spawnParticles(this.px, this.py + 0.6, this.pz, 10, 0x38bdf8);
    }

    const moveSpeed = this.getMoveSpeed();

    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      this.pvx = this.dashDirX * 26;
      this.pvz = this.dashDirZ * 26;
      this.pvy = 0;
    } else {
      const accel = this.onGround ? 55 : 30;
      const targetVx = wishX * moveSpeed;
      const targetVz = wishZ * moveSpeed;
      this.pvx = THREE.MathUtils.lerp(this.pvx, targetVx, 1 - Math.exp(-accel * dt));
      this.pvz = THREE.MathUtils.lerp(this.pvz, targetVz, 1 - Math.exp(-accel * dt));

      // Jump & Jetpack Double-Jump
      if (inp.jumpPressed) {
        const jumpPower = 12.2 + this.upgrades.thrusters * 0.7;
        if (this.onGround || this.coyoteTimer > 0) {
          this.pvy = jumpPower;
          this.onGround = false;
          this.coyoteTimer = 0;
          this.jumpsLeft = 1;
          cyberAudio.playJump(false);
          this.spawnParticles(this.px, this.py + 0.1, this.pz, 6, 0x94a3b8);
        } else if (this.jumpsLeft > 0) {
          this.pvy = jumpPower * 0.94;
          this.jumpsLeft = 0;
          cyberAudio.playJump(true);
          this.spawnParticles(this.px, this.py + 0.2, this.pz, 10, 0x22d3ee);
        }
      }

      // Gravity
      this.pvy = Math.max(-34, this.pvy - 30 * dt);
    }

    // Apply Movement & Collision
    this.moveAndCollidePlayer(dt);

    // Face movement direction or camera forward when firing
    if (inp.shootHeld || inp.shootPressed) {
      this.pYaw = this.camYaw + Math.PI;
    } else if (wishLen > 0.05) {
      this.pYaw = Math.atan2(wishX, wishZ);
    }

    // Animate Player Rig
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = this.pYaw;

    const horizSpeed = Math.hypot(this.pvx, this.pvz);
    if (this.onGround && horizSpeed > 0.5) {
      this.walkCycle += horizSpeed * dt * 1.4;
      const swing = Math.sin(this.walkCycle) * 0.55;
      this.playerRig.leftLeg.rotation.x = swing;
      this.playerRig.rightLeg.rotation.x = -swing;
    } else {
      this.playerRig.leftLeg.rotation.x = THREE.MathUtils.lerp(
        this.playerRig.leftLeg.rotation.x,
        0,
        10 * dt
      );
      this.playerRig.rightLeg.rotation.x = THREE.MathUtils.lerp(
        this.playerRig.rightLeg.rotation.x,
        0,
        10 * dt
      );
    }

    const jetActive = !this.onGround || this.dashTimer > 0;
    const flameScale = jetActive ? 1.15 + Math.sin(this.elapsed * 30) * 0.25 : 0.25;
    this.playerRig.thrusterLeft.scale.set(1, flameScale, 1);
    this.playerRig.thrusterRight.scale.set(1, flameScale, 1);

    const shieldMat = this.playerRig.shieldBubble
      .material as THREE.MeshBasicMaterial;
    shieldMat.opacity = this.invulnTimer > 0 ? 0.32 : 0;

    // Weapon Fire
    if ((inp.shootHeld || inp.shootPressed) && this.fireCooldown <= 0) {
      this.firePlayerWeapon();
    }

    // EMP Shockwave Nova
    if (
      inp.empPressed &&
      this.upgrades.empNova > 0 &&
      this.empCooldown <= 0
    ) {
      this.triggerEmpShockwave();
    }

    // Stove / Environmental Hazards
    for (const hz of this.world.hazards) {
      const dist = Math.hypot(this.px - hz.x, this.pz - hz.z);
      if (dist <= hz.radius && Math.abs(this.py - hz.y) < 0.7) {
        if (this.invulnTimer <= 0) {
          this.damagePlayer(10, hz.x, hz.z);
        }
      }
    }

    // Interactables (Drains & Secret Chests)
    if (inp.interactPressed) {
      const activeInter = this.findNearestInteractable();
      if (activeInter) {
        this.activateInteractable(activeInter);
      }
    }
  }

  private moveAndCollidePlayer(dt: number): void {
    const r = 0.42;
    const h = 1.45;

    // X Step
    this.px += this.pvx * dt;
    for (const c of this.world.colliders) {
      if (this.py + 0.2 >= c.maxY || this.py + h <= c.minY) continue;
      if (
        this.px + r > c.minX &&
        this.px - r < c.maxX &&
        this.pz + r > c.minZ &&
        this.pz - r < c.maxZ
      ) {
        if (this.pvx > 0) this.px = c.minX - r;
        else if (this.pvx < 0) this.px = c.maxX + r;
        this.pvx = 0;
      }
    }

    // Z Step
    this.pz += this.pvz * dt;
    for (const c of this.world.colliders) {
      if (this.py + 0.2 >= c.maxY || this.py + h <= c.minY) continue;
      if (
        this.px + r > c.minX &&
        this.px - r < c.maxX &&
        this.pz + r > c.minZ &&
        this.pz - r < c.maxZ
      ) {
        if (this.pvz > 0) this.pz = c.minZ - r;
        else if (this.pvz < 0) this.pz = c.maxZ + r;
        this.pvz = 0;
      }
    }

    // Clamp world perimeter cleanly
    if (this.currentZone === 'underground') {
      this.px = THREE.MathUtils.clamp(this.px, -21, 21);
      this.pz = THREE.MathUtils.clamp(this.pz, -17, 17);
    } else {
      this.px = THREE.MathUtils.clamp(this.px, -71, 71);
      this.pz = THREE.MathUtils.clamp(this.pz, -21.2, 21.2);
    }

    // Y Step & Ground/Platform/Ramp Check
    const prevY = this.py;
    this.py += this.pvy * dt;
    let landed = false;
    let groundHeight = -999;

    // Check Ramps first
    for (const ramp of this.world.ramps) {
      if (
        this.px >= ramp.minX - 0.2 &&
        this.px <= ramp.maxX + 0.2 &&
        this.pz >= ramp.minZ - 0.2 &&
        this.pz <= ramp.maxZ + 0.2
      ) {
        const t =
          ramp.axis === 'x'
            ? THREE.MathUtils.clamp(
                (this.px - ramp.minX) / (ramp.maxX - ramp.minX),
                0,
                1
              )
            : THREE.MathUtils.clamp(
                (this.pz - ramp.minZ) / (ramp.maxZ - ramp.minZ),
                0,
                1
              );
        const ry = THREE.MathUtils.lerp(ramp.yStart, ramp.yEnd, t);
        if (this.py <= ry + 0.28 && prevY >= ry - 0.85 && this.pvy <= 1.5) {
          groundHeight = Math.max(groundHeight, ry);
        }
      }
    }

    // Check Box Colliders top & bottom
    for (const c of this.world.colliders) {
      if (
        this.px + r > c.minX &&
        this.px - r < c.maxX &&
        this.pz + r > c.minZ &&
        this.pz - r < c.maxZ
      ) {
        if (this.pvy <= 0 && prevY >= c.maxY - 0.35 && this.py <= c.maxY) {
          groundHeight = Math.max(groundHeight, c.maxY);
        } else if (
          this.pvy > 0 &&
          prevY + h <= c.minY + 0.3 &&
          this.py + h >= c.minY
        ) {
          this.py = c.minY - h;
          this.pvy = 0;
        }
      }
    }

    if (this.py <= groundHeight && groundHeight > -900) {
      this.py = groundHeight;
      this.pvy = 0;
      landed = true;
    }

    if (landed) {
      this.onGround = true;
      this.coyoteTimer = 0.12;
      this.jumpsLeft = 2;
    } else {
      this.onGround = false;
    }

    // Safety void recovery if robot ever falls off edge
    const minVoidY = this.currentZone === 'underground' ? -26 : -9;
    if (this.py < minVoidY) {
      this.respawnPlayerAtZone(this.currentZone);
      this.showBanner('Emergency Thruster Recall');
    }
  }

  private findNearestInteractable(): InteractablePoint | null {
    let best: InteractablePoint | null = null;
    let bestDist = Infinity;
    for (const inter of this.world.interactables) {
      if (inter.action === 'secret_chest' && inter.opened) continue;
      const dist = Math.hypot(this.px - inter.x, this.pz - inter.z);
      if (dist <= inter.radius && Math.abs(this.py - inter.y) < 3.0 && dist < bestDist) {
        best = inter;
        bestDist = dist;
      }
    }
    return best;
  }

  private activateInteractable(inter: InteractablePoint): void {
    if (inter.action === 'enter_underground') {
      this.currentZone = 'underground';
      if (!this.unlockedZones.includes('underground')) {
        this.unlockedZones.push('underground');
      }
      this.px = 16;
      this.py = -16;
      this.pz = 10;
      this.pvx = 0;
      this.pvy = 0;
      this.pvz = 0;
      cyberAudio.playDash();
      this.showBanner('Discovered Hidden Underground Pipe Network!');
      if (this.missionIndex === 2) {
        this.advanceMission();
      }
      this.saveProgress();
      this.pushHud();
    } else if (inter.action === 'exit_to_kitchen') {
      this.currentZone = 'kitchen';
      this.px = 18;
      this.py = 0.05;
      this.pz = 11;
      this.pvx = 0;
      this.pvy = 0;
      this.pvz = 0;
      cyberAudio.playDash();
      this.showBanner('Returned to Giant Kitchen Counter');
      this.pushHud();
    } else if (inter.action === 'secret_chest' && !inter.opened) {
      inter.opened = true;
      if (inter.mesh) {
        inter.mesh.scale.set(1, 0.55, 1);
      }
      if (inter.secretId && !this.secretsFound.includes(inter.secretId)) {
        this.secretsFound.push(inter.secretId);
      }
      this.resources.scrap += 8;
      this.resources.battery += 3;
      this.resources.tech += 2;
      cyberAudio.playPickup('tech');
      this.spawnParticles(inter.x, inter.y + 0.8, inter.z, 18, 0x38bdf8);
      this.showBanner(
        `Secret Found (${this.secretsFound.length}/5)! +8 Scrap · +3 Battery · +2 Tech`
      );
      this.saveProgress();
      this.pushHud();
    }
  }

  private updateZoneTracking(): void {
    if (this.py < -8) {
      this.currentZone = 'underground';
      return;
    }
    if (this.px > 26) {
      this.currentZone = 'garage';
      if (!this.unlockedZones.includes('garage')) {
        this.unlockedZones.push('garage');
      }
    } else if (this.px < -26) {
      this.currentZone = 'garden';
      if (!this.unlockedZones.includes('garden')) {
        this.unlockedZones.push('garden');
      }
    } else {
      this.currentZone = 'kitchen';
    }
  }

  private firePlayerWeapon(): void {
    const spec = WEAPON_SPECS[this.activeWeapon];
    this.fireCooldown = spec.fireRate;
    cyberAudio.playShoot(this.activeWeapon);

    // Base aim direction from camera forward
    const forwardX = -Math.sin(this.camYaw);
    const forwardZ = -Math.cos(this.camYaw);
    let aimY = -Math.sin(this.camPitch - 0.25) * 0.45;
    let dirX = forwardX;
    let dirZ = forwardZ;

    // Gentle smart aim-assist toward closest enemy in front cone for crisp 3D action feel
    let bestScore = Infinity;
    for (const e of this.enemies) {
      if (e.zone !== this.currentZone && Math.abs(e.y - this.py) > 6) continue;
      const dx = e.x - this.px;
      const dy = e.y + e.height * 0.5 - (this.py + 0.85);
      const dz = e.z - this.pz;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > 28 || dist < 0.5) continue;
      const dot = (dx * forwardX + dz * forwardZ) / Math.hypot(dx, dz);
      if (dot > 0.84 && dist < bestScore) {
        bestScore = dist;
        dirX = dx / dist;
        aimY = dy / dist;
        dirZ = dz / dist;
      }
    }

    const dmg = Math.round(spec.damage * this.getDamageMultiplier());
    const pierce = this.activeWeapon === 'railgun' ? 3 : 1;

    for (let i = 0; i < spec.pellets; i++) {
      const yawJitter = (Math.random() - 0.5) * spec.spread * 2;
      const pitchJitter = (Math.random() - 0.5) * spec.spread;
      const cosJ = Math.cos(yawJitter);
      const sinJ = Math.sin(yawJitter);
      const vx = (dirX * cosJ - dirZ * sinJ) * spec.projectileSpeed;
      const vz = (dirX * sinJ + dirZ * cosJ) * spec.projectileSpeed;
      const vy = (aimY + pitchJitter) * spec.projectileSpeed;

      const mesh = new THREE.Mesh(
        this.projGeo,
        new THREE.MeshBasicMaterial({ color: spec.color })
      );
      mesh.position.set(this.px, this.py + 0.85, this.pz);
      if (this.activeWeapon === 'railgun') mesh.scale.set(1.4, 1.4, 1.4);
      this.scene.add(mesh);

      this.projectiles.push({
        owner: 'player',
        x: this.px,
        y: this.py + 0.85,
        z: this.pz,
        vx,
        vy,
        vz,
        damage: dmg,
        life: 1.1,
        radius: 0.25,
        pierce,
        mesh,
      });
    }
  }

  private triggerEmpShockwave(): void {
    const level = this.upgrades.empNova;
    this.empCooldown = Math.max(3.2, 6.2 - level * 0.8);
    const radius = 5.5 + level * 1.8;
    const dmg = (36 + level * 22) * this.getDamageMultiplier();

    cyberAudio.playEmpNova();
    this.spawnParticles(this.px, this.py + 0.6, this.pz, 22, 0x38bdf8);

    const ringMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.4, 0.85, 32),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
      })
    );
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.set(this.px, this.py + 0.15, this.pz);
    this.scene.add(ringMesh);
    this.empRings.push({ mesh: ringMesh, life: 0.35 });

    // Clear enemy projectiles nearby
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      if (pr.owner !== 'enemy') continue;
      if (Math.hypot(pr.x - this.px, pr.z - this.pz) <= radius) {
        this.scene.remove(pr.mesh);
        this.projectiles.splice(i, 1);
      }
    }

    // Damage & stun nearby enemies
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      const d = Math.hypot(e.x - this.px, e.z - this.pz);
      if (d <= radius && Math.abs(e.y - this.py) < 4.5) {
        this.damageEnemy(e, dmg);
      }
    }
  }

  private updateEnemies(dt: number): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.attackCooldown = Math.max(0, e.attackCooldown - dt);

      const dx = this.px - e.x;
      const dz = this.pz - e.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      const verticalDiff = Math.abs(this.py - e.y);

      const sameRealm =
        (this.currentZone === 'underground' && e.zone === 'underground') ||
        (this.currentZone !== 'underground' && e.zone !== 'underground');

      const aggroRange = e.isBoss ? 22 : 17;
      const ringMat = e.telegraphRing.material as THREE.MeshBasicMaterial;

      if (!sameRealm || dist > aggroRange || verticalDiff > 7.5) {
        e.aiState = 'idle';
        ringMat.opacity = 0;
        e.headPart.rotation.y += 0.6 * dt;
        continue;
      }

      e.facingYaw = Math.atan2(dx, dz);
      e.group.rotation.y = e.facingYaw;

      if (e.aiState === 'idle') {
        e.aiState = 'chase';
      }

      if (e.aiState === 'chase') {
        ringMat.opacity = 0;
        if (e.speed > 0 && dist > (e.kind === 'turret' ? 12 : 2.1)) {
          const nx = dx / dist;
          const nz = dz / dist;
          const nextX = e.x + nx * e.speed * dt;
          const nextZ = e.z + nz * e.speed * dt;
          if (!this.pointBlockedByWall(nextX, e.y, nextZ, e.radius)) {
            e.x = nextX;
            e.z = nextZ;
          }
        }

        const attackRange =
          e.kind === 'turret' || e.kind === 'boss_garden'
            ? 16
            : e.isBoss
            ? 14
            : 4.5;

        if (dist <= attackRange && e.attackCooldown <= 0) {
          e.aiState = 'telegraph';
          e.stateDuration = e.isBoss ? 0.65 : 0.48;
          e.stateTimer = e.stateDuration;
        }
      } else if (e.aiState === 'telegraph') {
        e.stateTimer -= dt;
        const pulse = 0.4 + 0.55 * (1 - e.stateTimer / e.stateDuration);
        ringMat.opacity = pulse;
        const sc = 0.8 + (1 - e.stateTimer / e.stateDuration) * 0.45;
        e.telegraphRing.scale.set(sc, sc, 1);

        if (e.stateTimer <= 0) {
          e.aiState = 'attack';
          e.stateTimer = 0.25;
          ringMat.opacity = 0;
          this.performEnemyAttack(e, dx, dz, dist);
        }
      } else if (e.aiState === 'attack') {
        e.stateTimer -= dt;
        if (e.kind === 'roach' || e.kind === 'crusher' || e.kind === 'boss_kitchen' || e.kind === 'boss_garage' || e.kind === 'boss_underground') {
          const lunge = e.isBoss ? 14 : 11;
          const nx = dx / dist;
          const nz = dz / dist;
          const nextX = e.x + nx * lunge * dt;
          const nextZ = e.z + nz * lunge * dt;
          if (!this.pointBlockedByWall(nextX, e.y, nextZ, e.radius)) {
            e.x = nextX;
            e.z = nextZ;
          }
        }
        if (e.stateTimer <= 0) {
          e.aiState = 'recover';
          e.stateTimer = e.isBoss ? 0.55 : 0.7;
          e.attackCooldown = e.isBoss ? 1.15 : 1.35;
        }
      } else {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) e.aiState = 'chase';
      }

      e.group.position.set(e.x, e.y, e.z);

      // Contact damage
      if (
        this.invulnTimer <= 0 &&
        dist < e.radius + 0.48 &&
        Math.abs(this.py - e.y) < e.height
      ) {
        this.damagePlayer(e.damage, e.x, e.z);
      }
    }
  }

  private pointBlockedByWall(
    x: number,
    y: number,
    z: number,
    r: number
  ): boolean {
    for (const c of this.world.colliders) {
      if (y + 0.25 >= c.maxY || y + 1.2 <= c.minY) continue;
      if (
        x + r > c.minX &&
        x - r < c.maxX &&
        z + r > c.minZ &&
        z - r < c.maxZ
      ) {
        return true;
      }
    }
    return false;
  }

  private performEnemyAttack(
    e: EnemyEntity,
    dx: number,
    dz: number,
    dist: number
  ): void {
    if (e.kind === 'turret' || e.isBoss) {
      const shots = e.isBoss ? 3 : 1;
      const baseYaw = Math.atan2(dx, dz);
      for (let i = 0; i < shots; i++) {
        const offset = shots === 1 ? 0 : (i - 1) * 0.26;
        const a = baseYaw + offset;
        const spd = e.isBoss ? 22 : 19;
        const mesh = new THREE.Mesh(
          this.projGeo,
          new THREE.MeshBasicMaterial({ color: 0xff2a55 })
        );
        const sy = e.y + e.height * 0.6;
        mesh.position.set(e.x, sy, e.z);
        this.scene.add(mesh);
        this.projectiles.push({
          owner: 'enemy',
          x: e.x,
          y: sy,
          z: e.z,
          vx: Math.sin(a) * spd,
          vy: ((this.py + 0.7 - sy) / Math.max(1, dist)) * spd,
          vz: Math.cos(a) * spd,
          damage: e.damage,
          life: 2.2,
          radius: 0.26,
          pierce: 1,
          mesh,
        });
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, p.y, p.z);

      let remove = p.life <= 0;

      // Hit world obstacles
      if (!remove) {
        for (const c of this.world.colliders) {
          if (
            p.x > c.minX &&
            p.x < c.maxX &&
            p.y > c.minY &&
            p.y < c.maxY &&
            p.z > c.minZ &&
            p.z < c.maxZ
          ) {
            this.spawnParticles(p.x, p.y, p.z, 4, 0x94a3b8);
            remove = true;
            break;
          }
        }
      }

      if (!remove && p.owner === 'player') {
        // Check Crates
        for (const cr of this.crates) {
          if (cr.broken) continue;
          if (
            Math.abs(p.x - cr.x) < 0.85 &&
            Math.abs(p.y - (cr.y + 0.65)) < 0.85 &&
            Math.abs(p.z - cr.z) < 0.85
          ) {
            cr.hp -= p.damage;
            cyberAudio.playHit();
            if (cr.hp <= 0) {
              cr.broken = true;
              this.scene.remove(cr.mesh);
              cyberAudio.playExplosion(false);
              this.spawnParticles(cr.x, cr.y + 0.6, cr.z, 12, 0xd97706);
              this.spawnRuntimePickup(cr.drop, cr.drop === 'tech' ? 1 : 3, cr.x, cr.y, cr.z);
            }
            p.pierce -= 1;
            if (p.pierce <= 0) remove = true;
            break;
          }
        }

        // Check Enemies
        if (!remove) {
          for (let j = this.enemies.length - 1; j >= 0; j--) {
            const e = this.enemies[j];
            if (
              Math.hypot(p.x - e.x, p.z - e.z) <= e.radius + p.radius &&
              p.y >= e.y &&
              p.y <= e.y + e.height + 0.4
            ) {
              this.damageEnemy(e, p.damage);
              this.spawnParticles(p.x, p.y, p.z, 5, 0x38bdf8);
              p.pierce -= 1;
              if (p.pierce <= 0) remove = true;
              break;
            }
          }
        }
      } else if (!remove && p.owner === 'enemy') {
        if (
          this.invulnTimer <= 0 &&
          Math.hypot(p.x - this.px, p.z - this.pz) <= 0.65 &&
          p.y >= this.py &&
          p.y <= this.py + 1.5
        ) {
          this.damagePlayer(p.damage, p.x, p.z);
          remove = true;
        }
      }

      if (remove) {
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private damageEnemy(e: EnemyEntity, dmg: number): void {
    e.hp -= dmg;
    e.hitFlash = 0.1;
    if (e.hp > 0) {
      cyberAudio.playHit();
      return;
    }

    const idx = this.enemies.indexOf(e);
    if (idx !== -1) this.enemies.splice(idx, 1);
    this.scene.remove(e.group);
    this.enemiesDefeated += 1;

    cyberAudio.playExplosion(e.isBoss);
    this.spawnParticles(e.x, e.y + 0.8, e.z, e.isBoss ? 32 : 14, 0xf59e0b);

    // Drop loot
    this.spawnRuntimePickup('scrap', e.isBoss ? 10 : 2, e.x - 0.5, e.y, e.z);
    if (e.isBoss || Math.random() < 0.55) {
      this.spawnRuntimePickup('battery', e.isBoss ? 4 : 1, e.x + 0.5, e.y, e.z);
    }
    if (e.isBoss) {
      this.spawnRuntimePickup('tech', 3, e.x, e.y, e.z + 0.6);
      if (!this.defeatedBosses.includes(e.kind)) {
        this.defeatedBosses.push(e.kind);
      }
      this.syncGates();
      this.onBossDefeated(e.kind);
    }

    this.saveProgress();
    this.pushHud();
  }

  private onBossDefeated(kind: EnemyKind): void {
    if (kind === 'boss_kitchen') {
      this.showBanner('Pyro-Toast Defeated! Garage Bridge Unlocked East!');
      if (this.missionIndex <= 1) this.advanceMission(2);
    } else if (kind === 'boss_garage') {
      this.showBanner('Torque Rex Defeated! Garden Walkway Unlocked West!');
      if (this.missionIndex <= 3) this.advanceMission(4);
    } else if (kind === 'boss_garden') {
      this.showBanner('Hornet Prime Defeated! Cyber World Secured!');
      if (this.missionIndex <= 4) this.advanceMission(5);
      this.setScreenState('VICTORY');
    } else if (kind === 'boss_underground') {
      this.showBanner('Secret Boss Copperjaw Matriarch Defeated! +3 Tech Cores');
    }
  }

  private advanceMission(forceIndex?: number): void {
    const next = forceIndex ?? this.missionIndex + 1;
    if (next <= this.missionIndex) return;
    this.missionIndex = next;
    this.resources.scrap += 6;
    this.resources.battery += 3;
    this.resources.tech += 1;
    cyberAudio.playCraft();
    this.saveProgress();
  }

  private spawnRuntimePickup(
    kind: ResourceKind,
    amount: number,
    x: number,
    y: number,
    z: number
  ): void {
    const g = buildCollectibleGroup(kind);
    g.position.set(x, y, z);
    this.scene.add(g);
    this.pickups.push({
      id: `rt_${Math.random()}`,
      kind,
      amount,
      x,
      y,
      z,
      phase: Math.random() * Math.PI * 2,
      collected: false,
      group: g,
    });
  }

  private updatePickups(dt: number): void {
    const magnetRange = 2.6 + this.upgrades.magnet * 1.4;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.phase += dt * 3.2;
      pk.group.rotation.y += 2.1 * dt;
      pk.group.position.y = pk.y + Math.sin(pk.phase) * 0.14;

      const dx = this.px - pk.x;
      const dy = this.py - pk.y;
      const dz = this.pz - pk.z;
      const dist = Math.hypot(dx, dy, dz);

      if (dist < magnetRange && dist > 0.1) {
        const pull = 12 * dt;
        pk.x += (dx / dist) * pull;
        pk.y += (dy / dist) * pull;
        pk.z += (dz / dist) * pull;
        pk.group.position.set(pk.x, pk.y, pk.z);
      }

      if (dist < 1.25) {
        this.resources[pk.kind] += pk.amount;
        if (pk.kind === 'battery') {
          this.hp = Math.min(this.getMaxHp(), this.hp + 15 + this.upgrades.magnet * 4);
          this.energy = Math.min(100, this.energy + 35);
        }
        cyberAudio.playPickup(pk.kind);
        this.scene.remove(pk.group);
        this.pickups.splice(i, 1);

        // Check Mission 0 (Collect 8 Scrap)
        if (this.missionIndex === 0 && this.resources.scrap >= 8) {
          this.advanceMission(1);
          this.showBanner('Mission Complete! Defeat Pyro-Toast in the Kitchen');
        }
        this.saveProgress();
        this.pushHud();
      }
    }
  }

  private damagePlayer(amount: number, srcX: number, srcZ: number): void {
    if (this.invulnTimer > 0) return;
    this.hp = Math.max(0, this.hp - amount);
    this.invulnTimer = 0.75;
    cyberAudio.playHurt();

    const dx = this.px - srcX;
    const dz = this.pz - srcZ;
    const len = Math.hypot(dx, dz) || 1;
    this.pvx = (dx / len) * 9;
    this.pvz = (dz / len) * 9;
    this.pvy = 4.5;

    this.spawnParticles(this.px, this.py + 0.8, this.pz, 10, 0xf43f5e);
    this.pushHud();

    if (this.hp <= 0) {
      this.setScreenState('GAME_OVER');
    }
  }

  private spawnParticles(
    x: number,
    y: number,
    z: number,
    count: number,
    colorHex: number
  ): void {
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.particleGeo, mat);
      m.position.set(x, y, z);
      this.scene.add(m);
      this.particles.push({
        x,
        y,
        z,
        vx: (Math.random() - 0.5) * 11,
        vy: 2 + Math.random() * 7,
        vz: (Math.random() - 0.5) * 11,
        life: 0.45,
        maxLife: 0.45,
        mesh: m,
      });
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.scene.remove(pt.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      pt.vy -= 18 * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.z += pt.vz * dt;
      pt.mesh.position.set(pt.x, pt.y, pt.z);
      const s = pt.life / pt.maxLife;
      pt.mesh.scale.setScalar(s);
    }
  }

  private updateEmpRings(dt: number): void {
    for (let i = this.empRings.length - 1; i >= 0; i--) {
      const r = this.empRings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.scene.remove(r.mesh);
        r.mesh.geometry.dispose();
        (r.mesh.material as THREE.Material).dispose();
        this.empRings.splice(i, 1);
        continue;
      }
      const p = 1 - r.life / 0.35;
      const sc = 1 + p * (7 + this.upgrades.empNova * 2);
      r.mesh.scale.set(sc, sc, 1);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - p;
    }
  }

  private updateCameraAndLight(dt: number): void {
    const camDist = 7.4;
    const horiz = Math.cos(this.camPitch) * camDist;
    const vert = Math.sin(this.camPitch) * camDist;

    _camDesired.set(
      this.px + Math.sin(this.camYaw) * horiz,
      this.py + 2.1 + vert,
      this.pz + Math.cos(this.camYaw) * horiz
    );

    // Prevent camera from clipping behind underground ceiling/walls
    if (this.currentZone === 'underground') {
      _camDesired.y = Math.min(-6.2, _camDesired.y);
      _camDesired.x = THREE.MathUtils.clamp(_camDesired.x, -21, 21);
      _camDesired.z = THREE.MathUtils.clamp(_camDesired.z, -17, 17);
    } else {
      _camDesired.z = Math.min(24, _camDesired.z);
    }

    this.camera.position.lerp(_camDesired, 1 - Math.exp(-12 * dt));
    _camTarget.set(this.px, this.py + 1.15, this.pz);
    this.camera.lookAt(_camTarget);

    // Move shadow frustum smoothly with player
    this.keyLight.position.set(this.px + 14, this.py + 26, this.pz + 16);
    this.keyLight.target.position.set(this.px, this.py, this.pz);
    this.keyLight.target.updateMatrixWorld();
  }

  private getMissionMeta(): {
    title: string;
    description: string;
    progress: string;
  } {
    switch (this.missionIndex) {
      case 0:
        return {
          title: 'Scavenger Awakening',
          description: 'Collect 8 Scrap Metal on the Kitchen Counter.',
          progress: `${Math.min(8, this.resources.scrap)} / 8 Scrap`,
        };
      case 1:
        return {
          title: 'Kitchen Overlord',
          description: 'Defeat Pyro-Toast near the Toaster & Stove.',
          progress: this.defeatedBosses.includes('boss_kitchen') ? 'Done' : '0 / 1 Boss',
        };
      case 2:
        return {
          title: 'Beneath the Drain',
          description: 'Find the Sink Drain Grate (East corner) & press E.',
          progress: this.unlockedZones.includes('underground') ? 'Found' : 'Unexplored',
        };
      case 3:
        return {
          title: 'Garage Workbench',
          description: 'Cross East bridge and defeat Torque Rex.',
          progress: this.defeatedBosses.includes('boss_garage') ? 'Done' : '0 / 1 Boss',
        };
      case 4:
        return {
          title: 'Garden Sentinel',
          description: 'Cross West bridge and defeat Hornet Prime.',
          progress: this.defeatedBosses.includes('boss_garden') ? 'Done' : '0 / 1 Boss',
        };
      default:
        return {
          title: 'Free Exploration',
          description: 'Uncover all 5 Secret Vaults & defeat Copperjaw Matriarch.',
          progress: `${this.secretsFound.length} / 5 Secrets`,
        };
    }
  }

  public pushHud(): void {
    const activeBoss = this.enemies.find(
      (e) =>
        e.isBoss &&
        e.zone === this.currentZone &&
        Math.hypot(e.x - this.px, e.z - this.pz) < 26
    );
    const inter = this.findNearestInteractable();
    const m = this.getMissionMeta();

    this.onHudUpdate({
      hp: Math.ceil(this.hp),
      maxHp: this.getMaxHp(),
      energy: Math.ceil(this.energy),
      maxEnergy: 100,
      dashCooldown: this.dashCooldown,
      dashMaxCooldown: 1.15,
      empCooldown: this.empCooldown,
      empMaxCooldown: Math.max(3.2, 6.2 - this.upgrades.empNova * 0.8),
      empUnlocked: this.upgrades.empNova > 0,
      zone: this.currentZone,
      zoneName: ZONE_INFOS[this.currentZone].name,
      unlockedZones: [...this.unlockedZones],
      resources: { ...this.resources },
      activeChassis: this.activeChassis,
      unlockedChassis: [...this.unlockedChassis],
      activeWeapon: this.activeWeapon,
      unlockedWeapons: [...this.unlockedWeapons],
      upgrades: { ...this.upgrades },
      missionIndex: this.missionIndex,
      missionTitle: m.title,
      missionDescription: m.description,
      missionProgressText: m.progress,
      defeatedBosses: [...this.defeatedBosses],
      secretsFound: [...this.secretsFound],
      totalSecrets: 5,
      enemiesDefeated: this.enemiesDefeated,
      bossBar: activeBoss
        ? {
            name: activeBoss.bossName ?? 'Zone Boss',
            hp: Math.max(0, Math.ceil(activeBoss.hp)),
            maxHp: activeBoss.maxHp,
            zone: activeBoss.zone,
          }
        : null,
      interactPrompt: inter ? inter.label : null,
      bannerMessage: this.bannerMessage,
      pointerLocked: this.pointerLocked,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.textures.dispose();
    this.projGeo.dispose();
    this.particleGeo.dispose();
    this.crateMat.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
