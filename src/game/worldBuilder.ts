import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';
import { EnemyKind, ResourceKind, ZoneId } from './types';

export interface BoxCollider {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  zone: ZoneId;
  tag?: string;
}

export interface RampCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  yStart: number;
  yEnd: number;
  axis: 'x' | 'z'; // direction of ascent from min -> max
  zone: ZoneId;
}

export interface HazardZone {
  x: number;
  y: number;
  z: number;
  radius: number;
  damagePerSec: number;
}

export interface InteractablePoint {
  id: string;
  label: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  action: 'enter_underground' | 'exit_to_kitchen' | 'exit_to_garden' | 'secret_chest';
  secretId?: string;
  opened?: boolean;
  mesh?: THREE.Group;
}

export interface GateBarrier {
  id: string;
  requiredBoss: EnemyKind;
  unlockZone: ZoneId;
  collider: BoxCollider;
  mesh: THREE.Mesh;
  unlocked: boolean;
}

export interface SpawnBlueprint {
  id: string;
  kind: EnemyKind;
  zone: ZoneId;
  x: number;
  y: number;
  z: number;
}

export interface PickupBlueprint {
  id: string;
  kind: ResourceKind;
  amount: number;
  zone: ZoneId;
  x: number;
  y: number;
  z: number;
}

export interface CrateBlueprint {
  id: string;
  zone: ZoneId;
  x: number;
  y: number;
  z: number;
  drop: ResourceKind;
}

export interface WorldData {
  colliders: BoxCollider[];
  ramps: RampCollider[];
  hazards: HazardZone[];
  interactables: InteractablePoint[];
  gates: GateBarrier[];
  enemySpawns: SpawnBlueprint[];
  pickupSpawns: PickupBlueprint[];
  crateSpawns: CrateBlueprint[];
}

export function buildGiantWorld(
  scene: THREE.Scene,
  textures: ProceduralTextureSet
): WorldData {
  const colliders: BoxCollider[] = [];
  const ramps: RampCollider[] = [];
  const hazards: HazardZone[] = [];
  const interactables: InteractablePoint[] = [];
  const gates: GateBarrier[] = [];

  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    yBottom: number,
    z: number,
    mat: THREE.Material,
    zone: ZoneId,
    castShadow = true,
    addCollider = true
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, yBottom + h * 0.5, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    scene.add(mesh);
    if (addCollider) {
      colliders.push({
        minX: x - w * 0.5,
        maxX: x + w * 0.5,
        minY: yBottom,
        maxY: yBottom + h,
        minZ: z - d * 0.5,
        maxZ: z + d * 0.5,
        zone,
      });
    }
    return mesh;
  };

  const addCylinderPlatform = (
    rTop: number,
    rBot: number,
    h: number,
    x: number,
    yBottom: number,
    z: number,
    mat: THREE.Material,
    zone: ZoneId,
    segments = 24
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop, rBot, h, segments),
      mat
    );
    mesh.position.set(x, yBottom + h * 0.5, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    const r = Math.max(rTop, rBot) * 0.92;
    colliders.push({
      minX: x - r,
      maxX: x + r,
      minY: yBottom,
      maxY: yBottom + h,
      minZ: z - r,
      maxZ: z + r,
      zone,
    });
    return mesh;
  };

  const addRamp = (
    w: number,
    d: number,
    thickness: number,
    xCenter: number,
    zCenter: number,
    yStart: number,
    yEnd: number,
    axis: 'x' | 'z',
    mat: THREE.Material,
    zone: ZoneId
  ): void => {
    const span = axis === 'x' ? w : d;
    const dy = yEnd - yStart;
    const len = Math.hypot(span, dy);
    const angle = Math.atan2(dy, span);

    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(
        axis === 'x' ? len : w,
        thickness,
        axis === 'z' ? len : d
      ),
      mat
    );
    mesh.position.set(xCenter, (yStart + yEnd) * 0.5 - thickness * 0.45, zCenter);
    if (axis === 'x') mesh.rotation.z = angle;
    else mesh.rotation.x = -angle;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);

    ramps.push({
      minX: xCenter - w * 0.5,
      maxX: xCenter + w * 0.5,
      minZ: zCenter - d * 0.5,
      maxZ: zCenter + d * 0.5,
      yStart,
      yEnd,
      axis,
      zone,
    });
  };

  // Shared PBR Materials
  const counterMat = new THREE.MeshStandardMaterial({
    map: textures.counter,
    roughness: 0.35,
    metalness: 0.08,
  });
  const tileMat = new THREE.MeshStandardMaterial({
    map: textures.tile,
    roughness: 0.25,
    metalness: 0.05,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.wood,
    roughness: 0.72,
    metalness: 0.05,
  });
  const gardenMat = new THREE.MeshStandardMaterial({
    map: textures.garden,
    roughness: 0.85,
    metalness: 0.02,
  });
  const undergroundMat = new THREE.MeshStandardMaterial({
    map: textures.underground,
    roughness: 0.65,
    metalness: 0.35,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    map: textures.brushedMetal,
    roughness: 0.24,
    metalness: 0.88,
  });
  const cerealMat = new THREE.MeshStandardMaterial({
    map: textures.cereal,
    roughness: 0.55,
    metalness: 0.05,
  });
  const ceramicWhite = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.18,
    metalness: 0.05,
  });
  const redPaint = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.32,
    metalness: 0.55,
  });
  const bluePlastic = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.4,
    metalness: 0.15,
  });
  const terracottaMat = new THREE.MeshStandardMaterial({
    color: 0xc2410c,
    roughness: 0.82,
    metalness: 0.04,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xb45309,
    roughness: 0.28,
    metalness: 0.85,
  });
  const darkIron = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.6,
    metalness: 0.55,
  });

  // ==========================================
  // 1. GIANT KITCHEN COUNTERTOP (X: -24..24, Z: -22..22)
  // ==========================================
  addBox(48, 2, 44, 0, -2, 0, counterMat, 'kitchen', false, true);
  // Backsplash wall & counter lip
  addBox(48, 16, 1.5, 0, 0, -22.5, tileMat, 'kitchen', true, true);
  addBox(48, 1.2, 1.0, 0, 0, 22.5, darkIron, 'kitchen', false, true);

  // Giant Wall Electrical Outlet on Backsplash
  const outletPlate = new THREE.Mesh(
    new THREE.BoxGeometry(3.6, 5.2, 0.35),
    ceramicWhite
  );
  outletPlate.position.set(0, 7.5, -21.6);
  scene.add(outletPlate);

  // Giant Toaster (at -9, -8) + Cutting Board Ramp
  addBox(7.2, 4.6, 4.6, -9, 0, -8, steelMat, 'kitchen', true, true);
  // Toaster slots on top
  addBox(5.2, 0.12, 0.9, -9, 4.6, -9.0, darkIron, 'kitchen', false, false);
  addBox(5.2, 0.12, 0.9, -9, 4.6, -7.0, darkIron, 'kitchen', false, false);
  // Toaster push lever
  addBox(0.5, 0.6, 1.1, -5.15, 2.6, -8, darkIron, 'kitchen', true, false);
  // Wooden Cutting Board ramp leading up to Toaster
  addRamp(4.2, 6.2, 0.35, -9, -2.5, 0, 4.6, 'z', woodMat, 'kitchen');

  // Giant Cereal Box ("CYBER CRUNCH") + Sugar Cube Stairs (Secret #1)
  addBox(5.6, 8.6, 2.8, -17, 0, -13, cerealMat, 'kitchen', true, true);
  // Step blocks from toaster height to cereal box summit
  addBox(2.4, 2.6, 2.4, -14.5, 4.6, -10.5, ceramicWhite, 'kitchen', true, true);
  addBox(2.2, 6.5, 2.2, -17, 0, -9.2, ceramicWhite, 'kitchen', true, true);

  // Giant Ceramic Coffee Mug (at 8, 6) + Spoon Bridge (Secret #2)
  addCylinderPlatform(3.2, 3.0, 4.2, 8, 0, 6, ceramicWhite, 'kitchen', 28);
  // Coffee surface disc inside top of mug
  const coffeeDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(2.7, 2.7, 0.08, 24),
    new THREE.MeshStandardMaterial({
      color: 0x3b1f0e,
      roughness: 0.12,
      metalness: 0.1,
    })
  );
  coffeeDisc.position.set(8, 4.22, 6);
  scene.add(coffeeDisc);
  // Mug Handle
  const mugHandle = new THREE.Mesh(
    new THREE.TorusGeometry(1.4, 0.35, 12, 24, Math.PI),
    ceramicWhite
  );
  mugHandle.rotation.z = -Math.PI / 2;
  mugHandle.position.set(11.1, 2.2, 6);
  scene.add(mugHandle);
  // Spoon Ramp leaning up to mug
  addRamp(1.6, 7.2, 0.22, 8, 12.2, 0, 4.2, 'z', steelMat, 'kitchen');

  // Giant Stove Burner Hazard (at 13, -10)
  const stovePlate = new THREE.Mesh(
    new THREE.CylinderGeometry(4.4, 4.6, 0.3, 28),
    darkIron
  );
  stovePlate.position.set(13, 0.15, -10);
  stovePlate.receiveShadow = true;
  scene.add(stovePlate);
  const coilMat = new THREE.MeshStandardMaterial({
    color: 0xff4500,
    emissive: 0xff3300,
    emissiveIntensity: 2.0,
    roughness: 0.3,
  });
  for (const r of [1.4, 2.5, 3.6]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.16, 10, 32), coilMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(13, 0.34, -10);
    scene.add(ring);
  }
  hazards.push({ x: 13, y: 0, z: -10, radius: 4.0, damagePerSec: 18 });

  // Kitchen Sink Drain Grate -> Underground Entrance
  const drainFrame = new THREE.Mesh(
    new THREE.CylinderGeometry(2.2, 2.2, 0.18, 24),
    steelMat
  );
  drainFrame.position.set(18, 0.09, 14);
  scene.add(drainFrame);
  const drainGlow = new THREE.Mesh(
    new THREE.CylinderGeometry(1.6, 1.6, 0.22, 20),
    new THREE.MeshBasicMaterial({ color: 0x10b981 })
  );
  drainGlow.position.set(18, 0.1, 14);
  scene.add(drainGlow);
  interactables.push({
    id: 'kitchen_drain',
    label: 'Enter Underground Pipe Network',
    x: 18,
    y: 0,
    z: 14,
    radius: 3.0,
    action: 'enter_underground',
  });

  // ==========================================
  // BRIDGE EAST: Kitchen -> Garage (Yardstick Ruler)
  // ==========================================
  addBox(9.0, 0.4, 5.2, 26, -0.2, 0, woodMat, 'kitchen', true, true);
  // Laser Gate to Garage (unlocks on Pyro-Toast defeat)
  const garageGateMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 5.5, 5.4),
    new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.55,
    })
  );
  garageGateMesh.position.set(27.5, 2.75, 0);
  scene.add(garageGateMesh);
  const garageGateCollider: BoxCollider = {
    minX: 27.1,
    maxX: 27.9,
    minY: 0,
    maxY: 6,
    minZ: -3.2,
    maxZ: 3.2,
    zone: 'kitchen',
  };
  colliders.push(garageGateCollider);
  gates.push({
    id: 'gate_garage',
    requiredBoss: 'boss_kitchen',
    unlockZone: 'garage',
    collider: garageGateCollider,
    mesh: garageGateMesh,
    unlocked: false,
  });

  // ==========================================
  // 2. GARAGE WORKBENCH (X: 28..72, Z: -22..22)
  // ==========================================
  addBox(44, 2, 44, 50, -2, 0, woodMat, 'garage', false, true);
  addBox(44, 16, 1.5, 50, 0, -22.5, darkIron, 'garage', true, true);

  // Giant Red Toolbox (at 56, -11) + Wrench Ramp
  addBox(11, 5.2, 5.5, 56, 0, -11, redPaint, 'garage', true, true);
  addBox(4.0, 0.6, 0.6, 56, 5.2, -11, steelMat, 'garage', true, false);
  addRamp(3.4, 7.6, 0.32, 52, -4.6, 0, 5.2, 'z', steelMat, 'garage');

  // Giant Paint Cans (at 38, 10 and 42, 13)
  addCylinderPlatform(2.6, 2.6, 3.6, 38, 0, 10, steelMat, 'garage', 24);
  addCylinderPlatform(2.4, 2.4, 5.4, 42.5, 0, 13.5, bluePlastic, 'garage', 24);

  // Giant Car Battery Monument (at 62, 8)
  addBox(6.8, 4.4, 4.6, 62, 0, 8, darkIron, 'garage', true, true);
  addCylinderPlatform(0.55, 0.55, 0.9, 60, 4.4, 8, copperMat, 'garage', 16);
  addCylinderPlatform(0.55, 0.55, 0.9, 64, 4.4, 8, steelMat, 'garage', 16);

  // Giant Hex Nut Cover Blocks
  addCylinderPlatform(1.5, 1.5, 1.8, 44, 0, -6, steelMat, 'garage', 6);
  addCylinderPlatform(1.5, 1.5, 1.8, 48, 0, 8, steelMat, 'garage', 6);

  // ==========================================
  // BRIDGE WEST: Kitchen -> Garden (Garden Plank)
  // ==========================================
  addBox(9.0, 0.4, 5.2, -26, -0.2, 0, woodMat, 'kitchen', true, true);
  const gardenGateMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 5.5, 5.4),
    new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.55,
    })
  );
  gardenGateMesh.position.set(-27.5, 2.75, 0);
  scene.add(gardenGateMesh);
  const gardenGateCollider: BoxCollider = {
    minX: -27.9,
    maxX: -27.1,
    minY: 0,
    maxY: 6,
    minZ: -3.2,
    maxZ: 3.2,
    zone: 'kitchen',
  };
  colliders.push(gardenGateCollider);
  gates.push({
    id: 'gate_garden',
    requiredBoss: 'boss_garage',
    unlockZone: 'garden',
    collider: gardenGateCollider,
    mesh: gardenGateMesh,
    unlocked: false,
  });

  // ==========================================
  // 3. BACKYARD GARDEN PATIO (X: -72..-28, Z: -22..22)
  // ==========================================
  addBox(44, 2, 44, -50, -2, 0, gardenMat, 'garden', false, true);

  // Wooden Garden Fence along West/North perimeter (natural outdoor perimeter)
  for (let z = -20; z <= 20; z += 4.5) {
    addBox(1.2, 9.5, 3.8, -72.5, 0, z, woodMat, 'garden', true, true);
  }

  // Giant Terracotta Flowerpots + Trowel Ramp
  addCylinderPlatform(3.6, 2.8, 4.6, -54, 0, -10, terracottaMat, 'garden', 24);
  addCylinderPlatform(2.8, 2.2, 3.6, -40, 0, 12, terracottaMat, 'garden', 24);
  addRamp(2.8, 6.8, 0.25, -54, -3.8, 0, 4.6, 'z', steelMat, 'garden');

  // Giant Blue Watering Can (at -60, 9)
  addCylinderPlatform(2.8, 3.2, 4.4, -60, 0, 9, bluePlastic, 'garden', 22);
  // Spout
  const spout = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.7, 4.2, 12),
    bluePlastic
  );
  spout.position.set(-56.5, 2.6, 9);
  spout.rotation.z = -0.75;
  spout.castShadow = true;
  scene.add(spout);

  // InstancedMesh Giant Grass Blades framing the Garden (zero per-frame cost, high visual richness)
  const grassCount = 160;
  const grassGeo = new THREE.ConeGeometry(0.28, 3.4, 5);
  grassGeo.translate(0, 1.7, 0);
  const grassMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    roughness: 0.75,
    metalness: 0.05,
  });
  const grassMesh = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  for (let i = 0; i < grassCount; i++) {
    const gx = -71 + (i % 16) * 2.7 + (Math.random() - 0.5) * 1.4;
    const gz =
      i < 80
        ? -21 + Math.random() * 4.5
        : 16.5 + Math.random() * 4.5;
    dummy.position.set(gx, 0, gz);
    dummy.rotation.set(
      (Math.random() - 0.5) * 0.25,
      Math.random() * Math.PI,
      (Math.random() - 0.5) * 0.25
    );
    const sc = 0.75 + Math.random() * 0.65;
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(i, dummy.matrix);
    cTmp.setHSL(0.32 + Math.random() * 0.06, 0.55, 0.34 + Math.random() * 0.14);
    grassMesh.setColorAt(i, cTmp);
  }
  grassMesh.instanceMatrix.needsUpdate = true;
  if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
  grassMesh.computeBoundingSphere();
  scene.add(grassMesh);

  // Garden Drain Hatch -> Underground Shortcut
  const gardenDrain = new THREE.Mesh(
    new THREE.CylinderGeometry(2.0, 2.0, 0.2, 20),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  gardenDrain.position.set(-64, 0.1, -15);
  scene.add(gardenDrain);
  interactables.push({
    id: 'garden_drain',
    label: 'Enter Underground Pipe Network',
    x: -64,
    y: 0,
    z: -15,
    radius: 3.0,
    action: 'enter_underground',
  });

  // ==========================================
  // 4. HIDDEN UNDERGROUND PIPE NETWORK (X: -22..22, Z: -18..18, Y = -16)
  // ==========================================
  const UY = -16;
  addBox(44, 2, 36, 0, UY - 2, 0, undergroundMat, 'underground', false, true);
  // Subterranean boundary walls
  addBox(44, 12, 1.5, 0, UY, -18.5, darkIron, 'underground', false, true);
  addBox(44, 12, 1.5, 0, UY, 18.5, darkIron, 'underground', false, true);
  addBox(1.5, 12, 36, -22.5, UY, 0, darkIron, 'underground', false, true);
  addBox(1.5, 12, 36, 22.5, UY, 0, darkIron, 'underground', false, true);

  // Giant Copper & Industrial Pipes spanning the Underground
  const pipe1 = new THREE.Mesh(
    new THREE.CylinderGeometry(1.4, 1.4, 38, 20),
    copperMat
  );
  pipe1.rotation.z = Math.PI / 2;
  pipe1.position.set(0, UY + 1.4, -10);
  scene.add(pipe1);
  colliders.push({
    minX: -19,
    maxX: 19,
    minY: UY,
    maxY: UY + 2.8,
    minZ: -11.4,
    maxZ: -8.6,
    zone: 'underground',
  });

  // Elevated Underground Valve Platform (Secret #5 Vault)
  addBox(8.5, 3.2, 8.5, -14, UY, 10, copperMat, 'underground', true, true);
  addRamp(3.0, 6.2, 0.3, -14, 3.2, UY, UY + 3.2, 'z', steelMat, 'underground');

  // Glowing Underground Light Pipes
  const ugLight1 = new THREE.PointLight(0x22d3ee, 14, 28, 1.6);
  ugLight1.position.set(8, UY + 7, 6);
  scene.add(ugLight1);
  const ugLight2 = new THREE.PointLight(0xf59e0b, 14, 28, 1.6);
  ugLight2.position.set(-10, UY + 7, -6);
  scene.add(ugLight2);

  // Return Pad to Kitchen
  const returnPad = new THREE.Mesh(
    new THREE.CylinderGeometry(2.0, 2.0, 0.2, 20),
    new THREE.MeshBasicMaterial({ color: 0x10b981 })
  );
  returnPad.position.set(16, UY + 0.1, 12);
  scene.add(returnPad);
  interactables.push({
    id: 'ug_exit_kitchen',
    label: 'Climb Up to Kitchen Counter',
    x: 16,
    y: UY,
    z: 12,
    radius: 3.0,
    action: 'exit_to_kitchen',
  });

  // ==========================================
  // SECRET TECH CHESTS (5 Hidden Discoveries)
  // ==========================================
  const secretDefs: { id: string; label: string; x: number; y: number; z: number }[] = [
    { id: 'secret_cereal', label: 'Open Secret Vault: Cereal Summit', x: -17, y: 8.6, z: -13 },
    { id: 'secret_mug', label: 'Open Secret Vault: Espresso Rim', x: 8, y: 4.2, z: 6 },
    { id: 'secret_toolbox', label: 'Open Secret Vault: Toolbox Crown', x: 56, y: 5.2, z: -11 },
    { id: 'secret_planter', label: 'Open Secret Vault: Planter Canopy', x: -54, y: 4.6, z: -10 },
    { id: 'secret_underground', label: 'Open Secret Vault: Pipe Core', x: -14, y: UY + 3.2, z: 10 },
  ];

  for (const s of secretDefs) {
    const chestGroup = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.85, 1.0),
      copperMat
    );
    base.position.y = 0.42;
    const band = new THREE.Mesh(
      new THREE.BoxGeometry(1.46, 0.22, 1.06),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 1.8,
      })
    );
    band.position.y = 0.65;
    chestGroup.add(base, band);
    chestGroup.position.set(s.x, s.y, s.z);
    scene.add(chestGroup);

    interactables.push({
      id: s.id,
      label: s.label,
      x: s.x,
      y: s.y,
      z: s.z,
      radius: 2.6,
      action: 'secret_chest',
      secretId: s.id,
      opened: false,
      mesh: chestGroup,
    });
  }

  // ==========================================
  // ENEMY, PICKUP & CRATE SPAWN BLUEPRINTS
  // ==========================================
  const enemySpawns: SpawnBlueprint[] = [
    // Kitchen
    { id: 'k_r1', kind: 'roach', zone: 'kitchen', x: -5, y: 0, z: 2 },
    { id: 'k_r2', kind: 'roach', zone: 'kitchen', x: 6, y: 0, z: -2 },
    { id: 'k_r3', kind: 'roach', zone: 'kitchen', x: -14, y: 0, z: 8 },
    { id: 'k_t1', kind: 'turret', zone: 'kitchen', x: -9, y: 4.6, z: -8 },
    { id: 'k_t2', kind: 'turret', zone: 'kitchen', x: 16, y: 0, z: 2 },
    { id: 'k_boss', kind: 'boss_kitchen', zone: 'kitchen', x: 0, y: 0, z: -13 },

    // Garage
    { id: 'g_r1', kind: 'roach', zone: 'garage', x: 36, y: 0, z: -4 },
    { id: 'g_r2', kind: 'roach', zone: 'garage', x: 46, y: 0, z: 12 },
    { id: 'g_t1', kind: 'turret', zone: 'garage', x: 38, y: 3.6, z: 10 },
    { id: 'g_c1', kind: 'crusher', zone: 'garage', x: 46, y: 0, z: -10 },
    { id: 'g_c2', kind: 'crusher', zone: 'garage', x: 58, y: 0, z: 4 },
    { id: 'g_boss', kind: 'boss_garage', zone: 'garage', x: 54, y: 0, z: -1 },

    // Garden
    { id: 'gd_r1', kind: 'roach', zone: 'garden', x: -38, y: 0, z: -6 },
    { id: 'gd_r2', kind: 'roach', zone: 'garden', x: -52, y: 0, z: 12 },
    { id: 'gd_t1', kind: 'turret', zone: 'garden', x: -40, y: 3.6, z: 12 },
    { id: 'gd_c1', kind: 'crusher', zone: 'garden', x: -46, y: 0, z: -10 },
    { id: 'gd_c2', kind: 'crusher', zone: 'garden', x: -62, y: 0, z: -3 },
    { id: 'gd_boss', kind: 'boss_garden', zone: 'garden', x: -54, y: 0, z: 1 },

    // Underground
    { id: 'u_r1', kind: 'roach', zone: 'underground', x: 6, y: UY, z: 4 },
    { id: 'u_r2', kind: 'roach', zone: 'underground', x: -6, y: UY, z: -4 },
    { id: 'u_t1', kind: 'turret', zone: 'underground', x: 10, y: UY, z: -10 },
    { id: 'u_c1', kind: 'crusher', zone: 'underground', x: -4, y: UY, z: 8 },
    { id: 'u_boss', kind: 'boss_underground', zone: 'underground', x: -8, y: UY, z: -1 },
  ];

  const pickupSpawns: PickupBlueprint[] = [
    // Kitchen
    { id: 'p_k1', kind: 'scrap', amount: 3, zone: 'kitchen', x: -4, y: 0, z: 6 },
    { id: 'p_k2', kind: 'scrap', amount: 3, zone: 'kitchen', x: 4, y: 0, z: 4 },
    { id: 'p_k3', kind: 'battery', amount: 2, zone: 'kitchen', x: -12, y: 0, z: 2 },
    { id: 'p_k4', kind: 'scrap', amount: 4, zone: 'kitchen', x: -9, y: 4.6, z: -6.5 },
    { id: 'p_k5', kind: 'tech', amount: 1, zone: 'kitchen', x: -14.5, y: 7.2, z: -10.5 },
    { id: 'p_k6', kind: 'battery', amount: 2, zone: 'kitchen', x: 15, y: 0, z: 10 },
    // Garage
    { id: 'p_g1', kind: 'scrap', amount: 4, zone: 'garage', x: 34, y: 0, z: 2 },
    { id: 'p_g2', kind: 'battery', amount: 3, zone: 'garage', x: 42.5, y: 5.4, z: 13.5 },
    { id: 'p_g3', kind: 'tech', amount: 1, zone: 'garage', x: 62, y: 4.4, z: 8 },
    { id: 'p_g4', kind: 'scrap', amount: 4, zone: 'garage', x: 52, y: 0, z: 12 },
    // Garden
    { id: 'p_gd1', kind: 'scrap', amount: 4, zone: 'garden', x: -34, y: 0, z: 4 },
    { id: 'p_gd2', kind: 'battery', amount: 3, zone: 'garden', x: -60, y: 4.4, z: 9 },
    { id: 'p_gd3', kind: 'tech', amount: 1, zone: 'garden', x: -48, y: 0, z: -14 },
    // Underground
    { id: 'p_u1', kind: 'scrap', amount: 5, zone: 'underground', x: 4, y: UY, z: 0 },
    { id: 'p_u2', kind: 'battery', amount: 3, zone: 'underground', x: 12, y: UY, z: -4 },
    { id: 'p_u3', kind: 'tech', amount: 2, zone: 'underground', x: -12, y: UY, z: -10 },
  ];

  const crateSpawns: CrateBlueprint[] = [
    { id: 'c_k1', zone: 'kitchen', x: -16, y: 0, z: 12, drop: 'scrap' },
    { id: 'c_k2', zone: 'kitchen', x: 18, y: 0, z: -4, drop: 'battery' },
    { id: 'c_k3', zone: 'kitchen', x: -2, y: 0, z: 16, drop: 'scrap' },
    { id: 'c_g1', zone: 'garage', x: 36, y: 0, z: -14, drop: 'scrap' },
    { id: 'c_g2', zone: 'garage', x: 66, y: 0, z: -6, drop: 'battery' },
    { id: 'c_gd1', zone: 'garden', x: -35, y: 0, z: 15, drop: 'scrap' },
    { id: 'c_gd2', zone: 'garden', x: -65, y: 0, z: 2, drop: 'battery' },
    { id: 'c_u1', zone: 'underground', x: 0, y: UY, z: 12, drop: 'tech' },
  ];

  return {
    colliders,
    ramps,
    hazards,
    interactables,
    gates,
    enemySpawns,
    pickupSpawns,
    crateSpawns,
  };
}
