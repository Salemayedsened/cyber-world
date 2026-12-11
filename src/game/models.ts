import * as THREE from 'three';
import {
  CHASSIS_SPECS,
  EnemyKind,
  ResourceKind,
  RobotChassisId,
} from './types';

export interface PlayerRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  gunArm: THREE.Group;
  thrusterLeft: THREE.Mesh;
  thrusterRight: THREE.Mesh;
  visorMat: THREE.MeshStandardMaterial;
  shieldBubble: THREE.Mesh;
}

export function createContactShadow(
  shadowTex: THREE.CanvasTexture,
  radius: number
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(radius * 2, radius * 2);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.65,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.025;
  return mesh;
}

export function buildPlayerRobotRig(
  chassisId: RobotChassisId,
  shadowTex: THREE.CanvasTexture
): PlayerRig {
  const spec = CHASSIS_SPECS[chassisId];
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const primaryColor =
    chassisId === 'bolt'
      ? 0x2563eb
      : chassisId === 'aegis'
      ? 0xd97706
      : 0x059669;

  const armorMat = new THREE.MeshStandardMaterial({
    color: primaryColor,
    roughness: 0.3,
    metalness: 0.72,
  });
  const jointMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.72,
    metalness: 0.35,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.25,
    metalness: 0.85,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: spec.accentHex,
    emissive: spec.accentHex,
    emissiveIntensity: 2.2,
    roughness: 0.15,
    metalness: 0.1,
  });

  // Legs (pivoted near hip y = 0.45)
  const legGeo = new THREE.BoxGeometry(0.2, 0.44, 0.24);
  const leftLeg = new THREE.Mesh(legGeo, jointMat);
  leftLeg.position.set(-0.2, 0.24, 0);
  leftLeg.castShadow = true;

  const rightLeg = new THREE.Mesh(legGeo, jointMat);
  rightLeg.position.set(0.2, 0.24, 0);
  rightLeg.castShadow = true;

  // Boot accents
  const bootGeo = new THREE.BoxGeometry(0.23, 0.12, 0.32);
  const leftBoot = new THREE.Mesh(bootGeo, armorMat);
  leftBoot.position.set(0, -0.17, 0.04);
  leftLeg.add(leftBoot);

  const rightBoot = new THREE.Mesh(bootGeo, armorMat);
  rightBoot.position.set(0, -0.17, 0.04);
  rightLeg.add(rightBoot);

  bodyGroup.add(leftLeg, rightLeg);

  // Torso (Primary silhouette)
  const torsoWidth = chassisId === 'aegis' ? 0.72 : 0.58;
  const torso = new THREE.Mesh(
    new THREE.BoxGeometry(torsoWidth, 0.56, 0.44),
    armorMat
  );
  torso.position.y = 0.72;
  torso.castShadow = true;
  bodyGroup.add(torso);

  // Chest core plate
  const chestPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.28, 0.48),
    trimMat
  );
  chestPlate.position.set(0, 0.74, 0.01);
  bodyGroup.add(chestPlate);

  const chestCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 0.5, 16),
    visorMat
  );
  chestCore.rotation.x = Math.PI / 2;
  chestCore.position.set(0, 0.74, 0.02);
  bodyGroup.add(chestCore);

  // Heavy Pauldrons for MK-II Aegis
  if (chassisId === 'aegis') {
    const pauldronGeo = new THREE.BoxGeometry(0.24, 0.26, 0.48);
    const pL = new THREE.Mesh(pauldronGeo, trimMat);
    pL.position.set(-0.44, 0.9, 0);
    const pR = new THREE.Mesh(pauldronGeo, trimMat);
    pR.position.set(0.44, 0.9, 0);
    bodyGroup.add(pL, pR);
  }

  // Head + Visor + Antennas
  const head = new THREE.Mesh(
    new THREE.BoxGeometry(0.48, 0.36, 0.42),
    trimMat
  );
  head.position.y = 1.2;
  head.castShadow = true;
  bodyGroup.add(head);

  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.14, 0.08),
    visorMat
  );
  visor.position.set(0, 1.21, 0.2);
  bodyGroup.add(visor);

  const antGeo = new THREE.CylinderGeometry(0.02, 0.03, 0.26, 8);
  const ant1 = new THREE.Mesh(antGeo, jointMat);
  ant1.position.set(chassisId === 'volt' ? -0.16 : 0.16, 1.48, -0.04);
  bodyGroup.add(ant1);

  if (chassisId === 'volt') {
    const ant2 = new THREE.Mesh(antGeo, jointMat);
    ant2.position.set(0.16, 1.48, -0.04);
    bodyGroup.add(ant2);
  }

  // Twin Jetpack Thrusters on back
  const podGeo = new THREE.CylinderGeometry(0.09, 0.11, 0.4, 12);
  const podL = new THREE.Mesh(podGeo, jointMat);
  podL.position.set(-0.16, 0.74, -0.28);
  const podR = new THREE.Mesh(podGeo, jointMat);
  podR.position.set(0.16, 0.74, -0.28);
  bodyGroup.add(podL, podR);

  const flameGeo = new THREE.ConeGeometry(0.08, 0.22, 10);
  flameGeo.rotateX(Math.PI);
  const thrusterLeft = new THREE.Mesh(flameGeo, visorMat);
  thrusterLeft.position.set(-0.16, 0.46, -0.28);
  const thrusterRight = new THREE.Mesh(flameGeo, visorMat);
  thrusterRight.position.set(0.16, 0.46, -0.28);
  bodyGroup.add(thrusterLeft, thrusterRight);

  // Blaster Arm (right side)
  const gunArm = new THREE.Group();
  gunArm.position.set(torsoWidth * 0.5 + 0.12, 0.78, 0.04);
  const armBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.18, 0.44),
    jointMat
  );
  armBase.position.z = 0.14;
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.08, 0.36, 12),
    trimMat
  );
  barrel.rotation.x = Math.PI / 2;
  barrel.position.z = 0.44;
  const tip = new THREE.Mesh(
    new THREE.SphereGeometry(0.065, 10, 10),
    visorMat
  );
  tip.position.z = 0.62;
  gunArm.add(armBase, barrel, tip);
  bodyGroup.add(gunArm);

  // Left arm balance
  const leftArm = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.38, 0.18),
    armorMat
  );
  leftArm.position.set(-(torsoWidth * 0.5 + 0.11), 0.7, 0);
  bodyGroup.add(leftArm);

  // Contact shadow & Dash/Shield bubble
  root.add(createContactShadow(shadowTex, 0.58));

  const shieldBubble = new THREE.Mesh(
    new THREE.SphereGeometry(0.92, 18, 14),
    new THREE.MeshBasicMaterial({
      color: spec.accentHex,
      transparent: true,
      opacity: 0,
      wireframe: true,
    })
  );
  shieldBubble.position.y = 0.78;
  root.add(shieldBubble);

  return {
    root,
    bodyGroup,
    leftLeg,
    rightLeg,
    gunArm,
    thrusterLeft,
    thrusterRight,
    visorMat,
    shieldBubble,
  };
}

export function buildEnemyGroup(
  kind: EnemyKind,
  shadowTex: THREE.CanvasTexture
): { group: THREE.Group; headPart: THREE.Object3D; telegraphRing: THREE.Mesh } {
  const group = new THREE.Group();
  let headPart: THREE.Object3D = group;

  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x1f2937,
    roughness: 0.68,
    metalness: 0.45,
  });
  const redGlow = new THREE.MeshStandardMaterial({
    color: 0xff2a55,
    emissive: 0xff2a55,
    emissiveIntensity: 2.2,
    roughness: 0.2,
    metalness: 0.1,
  });
  const amberGlow = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 2.0,
    roughness: 0.2,
    metalness: 0.1,
  });

  if (kind === 'roach') {
    const shellMat = new THREE.MeshStandardMaterial({
      color: 0x7f1d1d,
      roughness: 0.35,
      metalness: 0.7,
    });
    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 0.36, 1.05),
      shellMat
    );
    hull.position.y = 0.42;
    hull.castShadow = true;
    group.add(hull);
    headPart = hull;

    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 10), redGlow);
    eyeL.position.set(-0.2, 0.48, 0.52);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.2;
    group.add(eyeL, eyeR);

    for (let side of [-1, 1]) {
      for (let zOff of [-0.35, 0, 0.35]) {
        const leg = new THREE.Mesh(
          new THREE.BoxGeometry(0.45, 0.08, 0.1),
          darkMetal
        );
        leg.position.set(side * 0.55, 0.24, zOff);
        leg.rotation.z = side * -0.45;
        group.add(leg);
      }
    }
    group.add(createContactShadow(shadowTex, 0.72));
  } else if (kind === 'turret') {
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.32,
      metalness: 0.82,
    });
    // Tripod base
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const leg = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.6, 0.22),
        darkMetal
      );
      leg.position.set(Math.cos(a) * 0.42, 0.32, Math.sin(a) * 0.42);
      leg.rotation.y = -a;
      leg.rotation.x = 0.3;
      group.add(leg);
    }
    const dome = new THREE.Group();
    dome.position.y = 0.88;
    const head = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.5, 0.5, 14),
      bodyMat
    );
    head.castShadow = true;
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.12, 0.85, 12),
      darkMetal
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.06, 0.55);
    const lens = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 12, 12),
      redGlow
    );
    lens.position.set(0, 0.14, 0.44);
    dome.add(head, barrel, lens);
    group.add(dome);
    headPart = dome;
    group.add(createContactShadow(shadowTex, 0.75));
  } else if (kind === 'crusher') {
    const hazardMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.42,
      metalness: 0.55,
    });
    const legGeo = new THREE.BoxGeometry(0.32, 0.75, 0.36);
    const legL = new THREE.Mesh(legGeo, darkMetal);
    legL.position.set(-0.34, 0.38, 0);
    const legR = new THREE.Mesh(legGeo, darkMetal);
    legR.position.set(0.34, 0.38, 0);
    const torso = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.95, 0.85),
      hazardMat
    );
    torso.position.y = 1.15;
    torso.castShadow = true;
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.16, 0.12),
      redGlow
    );
    visor.position.set(0, 1.32, 0.44);
    const armGeo = new THREE.BoxGeometry(0.34, 0.95, 0.42);
    const armL = new THREE.Mesh(armGeo, darkMetal);
    armL.position.set(-0.78, 1.0, 0.2);
    const armR = new THREE.Mesh(armGeo, darkMetal);
    armR.position.set(0.78, 1.0, 0.2);
    group.add(legL, legR, torso, visor, armL, armR);
    headPart = torso;
    group.add(createContactShadow(shadowTex, 1.0));
  } else if (kind === 'boss_kitchen') {
    // Pyro-Toast: Giant Rogue Toaster Overlord
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.18,
      metalness: 0.92,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      roughness: 0.45,
      metalness: 0.4,
    });
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.45, 2.0),
      darkMetal
    );
    base.position.y = 0.65;
    const legGeo = new THREE.BoxGeometry(0.45, 0.65, 0.55);
    const l1 = new THREE.Mesh(legGeo, darkMetal);
    l1.position.set(-0.85, 0.32, 0);
    const l2 = new THREE.Mesh(legGeo, darkMetal);
    l2.position.set(0.85, 0.32, 0);
    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(2.5, 2.1, 1.8),
      chromeMat
    );
    hull.position.y = 1.9;
    hull.castShadow = true;
    const grille = new THREE.Mesh(
      new THREE.BoxGeometry(1.7, 0.55, 0.12),
      amberGlow
    );
    grille.position.set(0, 2.15, 0.92);
    const slot1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.4, 1.1),
      trimMat
    );
    slot1.position.set(-0.55, 3.05, 0);
    const slot2 = slot1.clone();
    slot2.position.x = 0.55;
    group.add(base, l1, l2, hull, grille, slot1, slot2);
    headPart = hull;
    group.add(createContactShadow(shadowTex, 1.9));
  } else if (kind === 'boss_garage') {
    // Torque Rex: Giant Industrial Loader Titan
    const yellowMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.38,
      metalness: 0.62,
    });
    const legL = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 1.2, 0.7),
      darkMetal
    );
    legL.position.set(-0.7, 0.6, 0);
    const legR = legL.clone();
    legR.position.x = 0.7;
    const torso = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 1.7, 1.5),
      yellowMat
    );
    torso.position.y = 2.0;
    torso.castShadow = true;
    const eyeBar = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.25, 0.18),
      redGlow
    );
    eyeBar.position.set(0, 2.35, 0.76);
    const clawL = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 1.6, 0.75),
      darkMetal
    );
    clawL.position.set(-1.55, 1.75, 0.35);
    const clawR = clawL.clone();
    clawR.position.x = 1.55;
    group.add(legL, legR, torso, eyeBar, clawL, clawR);
    headPart = torso;
    group.add(createContactShadow(shadowTex, 2.1));
  } else if (kind === 'boss_garden') {
    // Hornet Prime: Hovering Multi-Rotor Bio-Drone
    const waspMat = new THREE.MeshStandardMaterial({
      color: 0x16a34a,
      roughness: 0.3,
      metalness: 0.75,
    });
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(1.15, 18, 16),
      waspMat
    );
    core.position.y = 2.2;
    core.scale.set(1, 0.85, 1.35);
    core.castShadow = true;
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.38, 12, 12),
      amberGlow
    );
    eye.position.set(0, 2.25, 1.3);
    for (let sx of [-1.45, 1.45]) {
      for (let sz of [-0.9, 0.9]) {
        const rotor = new THREE.Mesh(
          new THREE.CylinderGeometry(0.65, 0.65, 0.08, 14),
          darkMetal
        );
        rotor.position.set(sx, 2.65, sz);
        group.add(rotor);
      }
    }
    group.add(core, eye);
    headPart = core;
    group.add(createContactShadow(shadowTex, 1.9));
  } else {
    // Copperjaw Matriarch: Secret Underground Boss
    const copperMat = new THREE.MeshStandardMaterial({
      color: 0xb45309,
      roughness: 0.22,
      metalness: 0.88,
    });
    const carapace = new THREE.Mesh(
      new THREE.SphereGeometry(1.3, 18, 14),
      copperMat
    );
    carapace.scale.set(1.2, 0.65, 1.35);
    carapace.position.y = 1.2;
    carapace.castShadow = true;
    const eyeCluster = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.25, 0.25),
      redGlow
    );
    eyeCluster.position.set(0, 1.3, 1.55);
    for (let side of [-1, 1]) {
      for (let zOff of [-0.9, 0, 0.9]) {
        const leg = new THREE.Mesh(
          new THREE.BoxGeometry(1.2, 0.18, 0.22),
          darkMetal
        );
        leg.position.set(side * 1.45, 0.65, zOff);
        leg.rotation.z = side * -0.55;
        group.add(leg);
      }
    }
    group.add(carapace, eyeCluster);
    headPart = carapace;
    group.add(createContactShadow(shadowTex, 2.2));
  }

  // Telegraph ring at feet to clearly signal impending attacks
  const isBoss = kind.startsWith('boss_');
  const telegraphRing = new THREE.Mesh(
    new THREE.RingGeometry(isBoss ? 1.8 : 0.7, isBoss ? 2.15 : 0.9, 28),
    new THREE.MeshBasicMaterial({
      color: 0xff2a55,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
    })
  );
  telegraphRing.rotation.x = -Math.PI / 2;
  telegraphRing.position.y = 0.05;
  group.add(telegraphRing);

  return { group, headPart, telegraphRing };
}

export function buildCollectibleGroup(kind: ResourceKind): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'scrap') {
    const metal = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.28,
      metalness: 0.88,
    });
    const gear = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.09, 8, 14),
      metal
    );
    const bolt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 0.36, 6),
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.2,
        metalness: 0.9,
      })
    );
    gear.position.y = 0.42;
    bolt.position.y = 0.42;
    g.add(gear, bolt);
  } else if (kind === 'battery') {
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.2, 0.55, 14),
      new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x059669,
        emissiveIntensity: 0.9,
        roughness: 0.3,
        metalness: 0.5,
      })
    );
    body.position.y = 0.45;
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 0.1, 12),
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        roughness: 0.2,
        metalness: 0.9,
      })
    );
    cap.position.y = 0.76;
    g.add(body, cap);
  } else {
    // Rare glowing Tech Core
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.28, 0),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 2.0,
        roughness: 0.15,
        metalness: 0.2,
      })
    );
    core.position.y = 0.5;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.4, 0.04, 8, 20),
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.2,
        metalness: 0.9,
      })
    );
    ring.position.y = 0.5;
    g.add(core, ring);
  }
  return g;
}
