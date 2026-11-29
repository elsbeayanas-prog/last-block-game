import * as THREE from 'three';
import {
  createCrateTexture,
  createFloorTextures,
  createHazardPillarTexture,
} from './textures';
import type { LevelConfig, ObstacleBox, PickupKind } from './types';

export interface DestructibleVisual {
  id: string;
  mesh: THREE.Group;
  box: ObstacleBox;
  hp: number;
  destroyed: boolean;
}

export interface BuiltWorld {
  group: THREE.Group;
  destructibles: DestructibleVisual[];
  floorTexture: THREE.CanvasTexture;
  chaseRoadSegments?: THREE.Group[];
  heroCar?: THREE.Group;
  pursuitCars?: Array<{ group: THREE.Group; lightLeft: THREE.Mesh; lightRight: THREE.Mesh; baseX: number; phase: number }>;
  disposables: Array<{ dispose: () => void }>;
}

function makeMat(
  color: number,
  roughness = 0.72,
  metalness = 0.06,
  emissive = 0x000000,
  emissiveIntensity = 1
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    emissive,
    emissiveIntensity,
  });
}

function buildCompositeCar(bodyColor: number, isSports = false, isPolice = false): THREE.Group {
  const car = new THREE.Group();
  const paint = makeMat(bodyColor, 0.26, 0.45);
  const glass = makeMat(0x7dd3fc, 0.12, 0.35);
  const tire = makeMat(0x18181b, 0.88, 0.05);
  const rim = makeMat(0xe2e8f0, 0.25, 0.8);
  const headLight = makeMat(0xfef08a, 0.2, 0.2, 0xfef08a, 1.2);
  const tailLight = makeMat(0xef4444, 0.2, 0.2, 0xdc2626, 1.1);
  const bumper = makeMat(0x27272a, 0.55, 0.45);

  const length = isSports ? 4.3 : 4.1;
  const width = isSports ? 1.96 : 1.92;

  // Main chassis
  const hull = new THREE.Mesh(new THREE.BoxGeometry(width, 0.62, length), paint);
  hull.position.y = 0.56;
  hull.castShadow = true;
  hull.receiveShadow = true;
  car.add(hull);

  // Hood slope / cabin
  if (isSports) {
    // Convertible sports car matching poster!
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(width - 0.24, 0.44, 0.12), glass);
    windshield.position.set(0, 1.0, 0.48);
    windshield.rotation.x = -0.45;
    car.add(windshield);

    const interior = new THREE.Mesh(new THREE.BoxGeometry(width - 0.32, 0.28, 1.45), makeMat(0x27272a, 0.85, 0.05));
    interior.position.set(0, 0.84, -0.35);
    car.add(interior);

    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(width - 0.1, 0.08, 0.32), bumper);
    spoiler.position.set(0, 1.04, -length * 0.45);
    car.add(spoiler);
  } else {
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(width - 0.24, 0.54, length * 0.48), paint);
    cabin.position.set(0, 1.1, -0.15);
    cabin.castShadow = true;
    car.add(cabin);

    const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(width - 0.3, 0.38, length * 0.5), glass);
    frontGlass.position.set(0, 1.08, -0.15);
    car.add(frontGlass);
  }

  // Front & rear bumpers
  const fBump = new THREE.Mesh(new THREE.BoxGeometry(width + 0.06, 0.22, 0.2), bumper);
  fBump.position.set(0, 0.36, length * 0.5);
  const rBump = new THREE.Mesh(new THREE.BoxGeometry(width + 0.06, 0.22, 0.2), bumper);
  rBump.position.set(0, 0.36, -length * 0.5);
  car.add(fBump, rBump);

  // Headlights & taillights
  for (const sx of [-0.62, 0.62]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.08), headLight);
    hl.position.set(sx, 0.62, length * 0.5 + 0.02);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.08), tailLight);
    tl.position.set(sx, 0.62, -length * 0.5 - 0.02);
    car.add(hl, tl);
  }

  // Four wheels with rims
  const wheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.26, 12);
  const rimGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.28, 8);
  for (const sx of [-width * 0.48, width * 0.48]) {
    for (const sz of [-length * 0.31, length * 0.31]) {
      const w = new THREE.Mesh(wheelGeo, tire);
      w.rotation.z = Math.PI / 2;
      w.position.set(sx, 0.34, sz);
      const r = new THREE.Mesh(rimGeo, rim);
      r.rotation.z = Math.PI / 2;
      r.position.set(sx, 0.34, sz);
      car.add(w, r);
    }
  }

  if (isPolice) {
    const barBase = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 0.26), bumper);
    barBase.position.set(0, 1.42, -0.1);
    car.add(barBase);
  }

  return car;
}

function buildOliveTree(x: number, z: number, scale = 1): THREE.Group {
  const tree = new THREE.Group();
  tree.position.set(x, 0, z);
  tree.scale.setScalar(scale);

  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.52, 0.65, 8), makeMat(0xb85d38, 0.82, 0.02));
  pot.position.y = 0.325;
  tree.add(pot);

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 1.65, 8), makeMat(0x6b4423, 0.9, 0.02));
  trunk.position.y = 1.3;
  trunk.castShadow = true;
  tree.add(trunk);

  const foliageMat1 = makeMat(0x4d8b31, 0.85, 0.02);
  const foliageMat2 = makeMat(0x65a30d, 0.82, 0.02);
  const puffs: Array<[number, number, number, number, boolean]> = [
    [0, 2.55, 0, 1.05, true],
    [-0.62, 2.25, 0.3, 0.72, false],
    [0.64, 2.3, -0.25, 0.78, false],
    [0.12, 2.95, 0.22, 0.68, true],
  ];
  for (const [px, py, pz, r, alt] of puffs) {
    const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), alt ? foliageMat1 : foliageMat2);
    leaf.position.set(px, py, pz);
    leaf.castShadow = true;
    tree.add(leaf);
  }
  return tree;
}

function buildPalmTree(x: number, z: number, height = 6.2): THREE.Group {
  const palm = new THREE.Group();
  palm.position.set(x, 0, z);
  const trunkMat = makeMat(0x8a6142, 0.88, 0.02);
  for (let i = 0; i < 6; i++) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.24 - i * 0.02, 0.28 - i * 0.02, height / 6, 7), trunkMat);
    seg.position.set(Math.sin(i * 0.2) * 0.18, (i + 0.5) * (height / 6), 0);
    seg.rotation.z = -0.05;
    palm.add(seg);
  }
  const frondMat = makeMat(0x2e8540, 0.78, 0.02);
  for (let a = 0; a < 7; a++) {
    const angle = (a / 7) * Math.PI * 2;
    const frond = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 2.4), frondMat);
    frond.position.set(Math.sin(angle) * 1.15, height + 0.15, Math.cos(angle) * 1.15);
    frond.rotation.y = angle;
    frond.rotation.x = 0.35;
    palm.add(frond);
  }
  return palm;
}

function buildMediterraneanBuilding(
  x: number,
  z: number,
  w: number,
  h: number,
  d: number,
  wallColor: number,
  awningColor: number | null,
  hasDome = false
): THREE.Group {
  const b = new THREE.Group();
  b.position.set(x, 0, z);

  const wallMat = makeMat(wallColor, 0.84, 0.02);
  const trimMat = makeMat(0xf3e4c9, 0.8, 0.02);
  const windowMat = makeMat(0x2c4a62, 0.25, 0.2, 0xfbbf24, 0.28);
  const shutterMat = makeMat(0x246a73, 0.75, 0.04);

  const main = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  main.position.y = h * 0.5;
  main.castShadow = true;
  main.receiveShadow = true;
  b.add(main);

  // Roof cornice parapet
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(w + 0.28, 0.34, d + 0.28), trimMat);
  cornice.position.y = h + 0.15;
  b.add(cornice);

  // Upper floor arched/framed windows
  const cols = Math.max(1, Math.floor(w / 2.6));
  for (let i = 0; i < cols; i++) {
    const wx = -w * 0.5 + (i + 0.5) * (w / cols);
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.2, 0.12), windowMat);
    win.position.set(wx, h * 0.68, d * 0.5 + 0.03);
    b.add(win);

    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.16, 0.22), shutterMat);
    frame.position.set(wx, h * 0.68 - 0.64, d * 0.5 + 0.08);
    b.add(frame);
  }

  // Shopfront awning
  if (awningColor !== null) {
    const awning = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, 0.16, 1.35), makeMat(awningColor, 0.75, 0.04));
    awning.position.set(0, 2.7, d * 0.5 + 0.62);
    awning.rotation.x = 0.26;
    awning.castShadow = true;
    b.add(awning);

    const door = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.2, 0.12), makeMat(0x5c3c24, 0.82, 0.05));
    door.position.set(0, 1.1, d * 0.5 + 0.03);
    b.add(door);
  }

  // Landmark silhouette dome (Mediterranean skyline vista!)
  if (hasDome) {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.28, w * 0.3, 1.6, 12), trimMat);
    drum.position.y = h + 0.9;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(w * 0.3, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
      makeMat(0xe7c68b, 0.6, 0.12)
    );
    dome.position.y = h + 1.65;
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.14, 1.2, 6), makeMat(0xf59e0b, 0.3, 0.8));
    spire.position.y = h + 1.65 + w * 0.3 + 0.5;
    b.add(drum, dome, spire);
  }

  return b;
}

function buildObstacleVisual(
  box: ObstacleBox,
  crateTex: THREE.CanvasTexture,
  pillarTex: THREE.CanvasTexture
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(box.x, 0, box.z);

  if (box.kind === 'crate') {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(box.halfW * 2, box.height, box.halfD * 2),
      new THREE.MeshStandardMaterial({ map: crateTex, color: 0xffffff, roughness: 0.78, metalness: 0.04 })
    );
    m.position.y = box.height * 0.5;
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  } else if (box.kind === 'barrel') {
    const cyl = new THREE.Mesh(
      new THREE.CylinderGeometry(box.halfW, box.halfW, box.height, 12),
      makeMat(box.color ?? 0x2563eb, 0.45, 0.45)
    );
    cyl.position.y = box.height * 0.5;
    cyl.castShadow = true;
    cyl.receiveShadow = true;
    const ribMat = makeMat(0x1e293b, 0.35, 0.65);
    const rib1 = new THREE.Mesh(new THREE.TorusGeometry(box.halfW + 0.02, 0.04, 6, 14), ribMat);
    rib1.rotation.x = Math.PI / 2;
    rib1.position.y = box.height * 0.3;
    const rib2 = rib1.clone();
    rib2.position.y = box.height * 0.72;
    g.add(cyl, rib1, rib2);
  } else if (box.kind === 'car') {
    const car = buildCompositeCar(box.color ?? 0xd96b43, false, false);
    car.rotation.y = Math.PI / 2;
    g.add(car);
  } else if (box.kind === 'pillar') {
    const pil = new THREE.Mesh(
      new THREE.BoxGeometry(box.halfW * 2, box.height, box.halfD * 2),
      new THREE.MeshStandardMaterial({ map: pillarTex, color: 0xffffff, roughness: 0.7, metalness: 0.1 })
    );
    pil.position.y = box.height * 0.5;
    pil.castShadow = true;
    pil.receiveShadow = true;
    g.add(pil);
  } else if (box.kind === 'hvac') {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(box.halfW * 2, box.height, box.halfD * 2),
      makeMat(0x94a3b8, 0.48, 0.55)
    );
    body.position.y = box.height * 0.5;
    body.castShadow = true;
    const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.14, 12), makeMat(0x334155, 0.4, 0.7));
    fan.position.y = box.height + 0.06;
    g.add(body, fan);
  } else if (box.kind === 'stall') {
    const counter = new THREE.Mesh(
      new THREE.BoxGeometry(box.halfW * 2, 1.0, box.halfD * 1.8),
      makeMat(0x9a6539, 0.85, 0.02)
    );
    counter.position.y = 0.5;
    counter.castShadow = true;
    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(box.halfW * 2 + 0.3, 0.18, box.halfD * 2.2),
      makeMat(box.color ?? 0xdc2626, 0.72, 0.05)
    );
    canopy.position.y = 2.45;
    canopy.rotation.x = 0.18;
    canopy.castShadow = true;
    const poleMat = makeMat(0x5c3c24, 0.85, 0.05);
    for (const sx of [-box.halfW + 0.12, box.halfW - 0.12]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.45, 6), poleMat);
      pole.position.set(sx, 1.22, -box.halfD + 0.2);
      g.add(pole);
    }
    // Colorful produce piles
    const fruitColors = [0xef4444, 0xf59e0b, 0x22c55e];
    fruitColors.forEach((fc, idx) => {
      const pile = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.32, 0.72), makeMat(fc, 0.65, 0.04));
      pile.position.set(-1.1 + idx * 1.1, 1.15, 0);
      g.add(pile);
    });
    g.add(counter, canopy);
  }

  return g;
}

export function buildPickupMesh(kind: PickupKind): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'coin') {
    const coin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.1, 14),
      makeMat(0xfbbf24, 0.22, 0.85, 0xd97706, 0.35)
    );
    coin.rotation.x = Math.PI / 2;
    coin.position.y = 0.55;
    g.add(coin);
  } else if (kind === 'medkit') {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.45, 0.55),
      makeMat(0xf8fafc, 0.45, 0.08, 0x10b981, 0.18)
    );
    box.position.y = 0.42;
    const cross1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.58), makeMat(0x10b981, 0.4, 0.1));
    cross1.position.y = 0.42;
    const cross2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.32, 0.58), makeMat(0x10b981, 0.4, 0.1));
    cross2.position.y = 0.42;
    g.add(box, cross1, cross2);
  } else if (kind === 'energy') {
    const can = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.62, 12),
      makeMat(0x38bdf8, 0.25, 0.6, 0x0284c7, 0.5)
    );
    can.position.y = 0.5;
    g.add(can);
  } else if (kind === 'bat') {
    const bat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.05, 1.3, 10),
      makeMat(0xd49a5d, 0.55, 0.06, 0xf59e0b, 0.25)
    );
    bat.position.y = 0.72;
    bat.rotation.z = 0.48;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.72, 18),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    g.add(bat, ring);
  } else if (kind === 'pipe') {
    const pipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.075, 1.35, 10),
      makeMat(0xcbd5e1, 0.22, 0.88, 0x38bdf8, 0.25)
    );
    pipe.position.y = 0.72;
    pipe.rotation.z = 0.48;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.72, 18),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    g.add(pipe, ring);
  }
  return g;
}

export function buildDistrictWorld(level: LevelConfig, anisotropy: number): BuiltWorld {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const destructibles: DestructibleVisual[] = [];

  const floorTexSet = createFloorTextures(level.floorTheme, anisotropy);
  const crateTex = createCrateTexture(anisotropy);
  const pillarTex = createHazardPillarTexture(anisotropy);
  disposables.push(floorTexSet.map, floorTexSet.bumpMap, crateTex, pillarTex);

  if (level.mode === 'chase') {
    return buildChaseWorld(level, floorTexSet.map, floorTexSet.bumpMap, disposables);
  }

  // Extended surrounding city ground so there is NEVER a floating box in an empty void
  const outerGroundColor =
    level.floorTheme === 'neon'
      ? 0x100a1f
      : level.floorTheme === 'garage'
        ? 0x1e2530
        : level.floorTheme === 'rooftop'
          ? 0x3b263d
          : 0x7c6148;
  const outerGround = new THREE.Mesh(
    new THREE.PlaneGeometry(160, 160),
    makeMat(outerGroundColor, 0.92, 0.02)
  );
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.06;
  group.add(outerGround);

  // Main playable arena floor (offset +0.06 above outer ground, zero Z-fighting)
  const playW = level.arenaHalfW * 2 + 2;
  const playD = level.arenaHalfD * 2 + 2;
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTexSet.map,
    bumpMap: floorTexSet.bumpMap,
    bumpScale: 0.045,
    color: 0xffffff,
    roughness: level.floorTheme === 'neon' ? 0.32 : 0.78,
    metalness: level.floorTheme === 'neon' ? 0.35 : 0.05,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(playW, playD), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Perimeter curb / sidewalk border around arena
  const curbMat = makeMat(
    level.floorTheme === 'neon' ? 0x3b0764 : level.floorTheme === 'garage' ? 0x334155 : 0xc7a780,
    0.75,
    0.08
  );
  const northCurb = new THREE.Mesh(new THREE.BoxGeometry(playW + 2, 0.36, 1.4), curbMat);
  northCurb.position.set(0, 0.18, -level.arenaHalfD - 1.2);
  const westCurb = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.36, playD + 2), curbMat);
  westCurb.position.set(-level.arenaHalfW - 1.2, 0.18, 0);
  const eastCurb = westCurb.clone();
  eastCurb.position.x = level.arenaHalfW + 1.2;
  group.add(northCurb, westCurb, eastCurb);

  // Distinct Architectural Framing per District!
  if (level.id === 'old-quarter' || level.id === 'street-market') {
    const palette = [0xd68c59, 0xe2ab70, 0xc9744d, 0xdca56c, 0xc36d4a];
    const awnings = [0x0284c7, 0xdc2626, 0x0d9488, 0xd97706, 0x2563eb];
    for (let i = 0; i < 6; i++) {
      const bx = -15.5 + i * 6.2;
      const bh = 6.2 + (i % 3) * 1.8;
      group.add(
        buildMediterraneanBuilding(
          bx,
          -level.arenaHalfD - 4.4,
          5.7,
          bh,
          5.2,
          palette[i % palette.length],
          awnings[i % awnings.length],
          i === 2
        )
      );
    }
    // Side buildings for authentic narrow Mediterranean neighborhood feel
    for (let i = 0; i < 4; i++) {
      const bz = -7.5 + i * 6.0;
      group.add(
        buildMediterraneanBuilding(
          -level.arenaHalfW - 4.6,
          bz,
          5.2,
          6.5 + (i % 2) * 1.6,
          5.5,
          palette[(i + 1) % palette.length],
          awnings[(i + 2) % awnings.length],
          false
        )
      );
      group.add(
        buildMediterraneanBuilding(
          level.arenaHalfW + 4.6,
          bz,
          5.2,
          6.8 + ((i + 1) % 2) * 1.5,
          5.5,
          palette[(i + 3) % palette.length],
          null,
          false
        )
      );
    }

    // Lush olive trees framing courtyard corners
    group.add(buildOliveTree(-13.8, -8.5, 1.05));
    group.add(buildOliveTree(13.8, -8.6, 1.1));
    group.add(buildOliveTree(-14.2, 8.2, 0.95));

    // Street Market gets festive overhead bunting strings!
    if (level.id === 'street-market') {
      const flagColors = [0xef4444, 0xfacc15, 0x3b82f6, 0x10b981, 0xf97316];
      for (const fz of [-6.5, 0, 6.5]) {
        for (let i = 0; i < 14; i++) {
          const fx = -14 + i * 2.15;
          const sag = Math.sin((i / 13) * Math.PI) * 1.1;
          const flag = new THREE.Mesh(
            new THREE.ConeGeometry(0.32, 0.65, 3),
            makeMat(flagColors[i % flagColors.length], 0.6, 0.05)
          );
          flag.rotation.x = Math.PI;
          flag.position.set(fx, 5.4 - sag, fz);
          group.add(flag);
        }
      }
    }
  } else if (level.id === 'rooftop-run') {
    // Sunset rooftop parapet walls + iconic water tower + neighboring city skyline silhouettes
    const paraMat = makeMat(0x7c5d63, 0.85, 0.05);
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(playW + 2, 1.05, 0.7), paraMat);
    backWall.position.set(0, 0.52, -level.arenaHalfD - 0.8);
    group.add(backWall);

    // Tall Water Tower landmark in the spawn vista!
    const tower = new THREE.Group();
    tower.position.set(11.5, 0, -13.5);
    const legMat = makeMat(0x3f2d38, 0.65, 0.4);
    for (const sx of [-1.2, 1.2]) {
      for (const sz of [-1.2, 1.2]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 5.5, 6), legMat);
        leg.position.set(sx, 2.75, sz);
        tower.add(leg);
      }
    }
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.85, 3.2, 14), makeMat(0x9a6445, 0.78, 0.1));
    tank.position.y = 6.9;
    const roofCone = new THREE.Mesh(new THREE.ConeGeometry(2.05, 1.4, 14), makeMat(0x4b3842, 0.7, 0.2));
    roofCone.position.y = 9.2;
    tower.add(tank, roofCone);
    group.add(tower);

    // Surrounding sunset city skyline rooftops below
    const skyColors = [0x5d394c, 0x6f4354, 0x4b2f45, 0x7d4c55];
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const dist = 26 + (i % 3) * 5;
      const bh = 6 + (i % 4) * 3.5;
      const blk = new THREE.Mesh(
        new THREE.BoxGeometry(7, bh, 7),
        makeMat(skyColors[i % skyColors.length], 0.85, 0.04)
      );
      blk.position.set(Math.cos(angle) * dist, bh * 0.5 - 5.5, Math.sin(angle) * dist - 6);
      group.add(blk);
    }
  } else if (level.id === 'underground-garage') {
    // Concrete back wall + glowing overhead fluorescent strips + yellow safety railings
    const wallMat = makeMat(0x334155, 0.85, 0.08);
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(playW + 4, 6.2, 1.2), wallMat);
    backWall.position.set(0, 3.1, -level.arenaHalfD - 1.6);
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(1.2, 6.2, playD + 4), wallMat);
    leftWall.position.set(-level.arenaHalfW - 1.6, 3.1, 0);
    group.add(backWall, leftWall);

    // Glowing overhead light fixtures along the back wall
    const tubeMat = makeMat(0xe0f2fe, 0.15, 0.1, 0xbae6fd, 1.6);
    for (let x = -12; x <= 12; x += 6) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.18, 0.45), tubeMat);
      lamp.position.set(x, 5.2, -level.arenaHalfD - 0.6);
      group.add(lamp);
    }
  } else if (level.id === 'black-hq') {
    // Neon glowing center VIP floor ring + cyber-lounge walls + arcade/tech consoles
    const centerRing = new THREE.Mesh(
      new THREE.RingGeometry(4.4, 5.1, 36),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, side: THREE.DoubleSide })
    );
    centerRing.rotation.x = -Math.PI / 2;
    centerRing.position.y = 0.03;
    const innerRing = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 2.9, 32),
      new THREE.MeshBasicMaterial({ color: 0xe879f9, side: THREE.DoubleSide })
    );
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = 0.035;
    group.add(centerRing, innerRing);

    const wallMat = makeMat(0x1b1136, 0.52, 0.35);
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(playW + 4, 7.2, 1.2), wallMat);
    backWall.position.set(0, 3.6, -level.arenaHalfD - 1.6);
    group.add(backWall);

    // Neon accent panels & glowing Syndicate screens along the penthouse wall
    const screenColors = [0x22d3ee, 0xd946ef, 0xf59e0b, 0x38bdf8, 0xc026d3];
    for (let i = 0; i < 5; i++) {
      const sx = -12 + i * 6;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.8, 0.35), makeMat(0x0f172a, 0.35, 0.7));
      frame.position.set(sx, 3.2, -level.arenaHalfD - 0.9);
      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(3.3, 2.2),
        makeMat(screenColors[i], 0.2, 0.1, screenColors[i], 1.2)
      );
      screen.position.set(sx, 3.2, -level.arenaHalfD - 0.7);
      group.add(frame, screen);
    }
  }

  // Place Obstacles & Destructible Crates/Barrels
  for (const box of level.obstacles) {
    const mesh = buildObstacleVisual(box, crateTex, pillarTex);
    group.add(mesh);
    if (box.destructible) {
      destructibles.push({
        id: box.id,
        mesh,
        box,
        hp: box.hp ?? 30,
        destroyed: false,
      });
    }
  }

  return {
    group,
    destructibles,
    floorTexture: floorTexSet.map,
    disposables,
  };
}

function buildChaseWorld(
  level: LevelConfig,
  roadMap: THREE.CanvasTexture,
  roadBump: THREE.CanvasTexture,
  disposables: Array<{ dispose: () => void }>
): BuiltWorld {
  const group = new THREE.Group();

  // Sunlit coastal ocean & sandy promenade extending far beyond the boulevard
  const ocean = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 260),
    makeMat(0x0284c7, 0.22, 0.25)
  );
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(45, -0.4, -40);
  group.add(ocean);

  const promenade = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 260),
    makeMat(0xd6b58c, 0.85, 0.02)
  );
  promenade.rotation.x = -Math.PI / 2;
  promenade.position.set(-22, -0.08, -40);
  group.add(promenade);

  // Asphalt highway strip
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadMap,
    bumpMap: roadBump,
    bumpScale: 0.03,
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.05,
  });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(level.arenaHalfW * 2, 180), roadMat);
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0, -45);
  road.receiveShadow = true;
  group.add(road);

  // Repeating roadside scenery chunks (palm trees, coastal buildings, seawalls)
  const chaseRoadSegments: THREE.Group[] = [];
  const segLen = 28;
  for (let i = 0; i < 6; i++) {
    const seg = new THREE.Group();
    seg.position.z = 20 - i * segLen;

    // Low white coastal seawall on right, Mediterranean facade blocks on left
    const wallMat = makeMat(0xe7d9c4, 0.82, 0.04);
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.0, segLen - 0.5), wallMat);
    rightWall.position.set(level.arenaHalfW + 0.9, 0.5, 0);
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.0, segLen - 0.5), wallMat);
    leftWall.position.set(-level.arenaHalfW - 0.9, 0.5, 0);
    seg.add(rightWall, leftWall);

    // Palm trees along both sides
    seg.add(buildPalmTree(-level.arenaHalfW - 3.2, -5, 6.4));
    seg.add(buildPalmTree(level.arenaHalfW + 3.2, 5, 5.8));

    // Warm Mediterranean villa silhouette on left
    seg.add(
      buildMediterraneanBuilding(
        -level.arenaHalfW - 9.5,
        0,
        8.5,
        7 + (i % 2) * 2.4,
        14,
        i % 2 === 0 ? 0xd98a5b : 0xe3b178,
        0x0284c7,
        false
      )
    );

    group.add(seg);
    chaseRoadSegments.push(seg);
  }

  // Hero's Red Sports Convertible (matching the uploaded concept poster!)
  const heroCar = buildCompositeCar(0xdc2626, true, false);
  heroCar.rotation.y = Math.PI; // facing -Z down the highway
  // Add Hero bust sitting in the driver seat!
  const driverHead = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.38), makeMat(0xd79a72, 0.58, 0.02));
  driverHead.position.set(0.32, 1.24, -0.1);
  const driverHair = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), makeMat(0x1e1918, 0.88, 0.04));
  driverHair.position.set(0.32, 1.45, -0.1);
  const driverShirt = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.38, 0.32), makeMat(0x1f7a74, 0.78, 0.04));
  driverShirt.position.set(0.32, 0.96, -0.1);
  heroCar.add(driverHead, driverHair, driverShirt);
  heroCar.position.set(0, 0, 2);
  group.add(heroCar);

  // Two pursuing Syndicate Interceptor cars right behind the Hero with flashing lightbars
  const pursuitCars: BuiltWorld['pursuitCars'] = [];
  for (const cfg of [
    { x: -2.8, z: 7.4, phase: 0 },
    { x: 2.9, z: 8.8, phase: Math.PI },
  ]) {
    const pCar = buildCompositeCar(0x1d4ed8, false, true);
    pCar.rotation.y = Math.PI;
    const lightLeft = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.16, 0.22),
      makeMat(0xef4444, 0.15, 0.2, 0xef4444, 1.8)
    );
    lightLeft.position.set(-0.24, 1.52, -0.1);
    const lightRight = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.16, 0.22),
      makeMat(0x3b82f6, 0.15, 0.2, 0x3b82f6, 1.8)
    );
    lightRight.position.set(0.24, 1.52, -0.1);
    pCar.add(lightLeft, lightRight);
    pCar.position.set(cfg.x, 0, cfg.z);
    group.add(pCar);
    pursuitCars.push({ group: pCar, lightLeft, lightRight, baseX: cfg.x, phase: cfg.phase });
  }

  return {
    group,
    destructibles: [],
    floorTexture: roadMap,
    chaseRoadSegments,
    heroCar,
    pursuitCars,
    disposables,
  };
}
