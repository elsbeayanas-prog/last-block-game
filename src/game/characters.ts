import * as THREE from 'three';
import { OUTFITS } from './config';
import type { EnemyArchetype, OutfitId, WeaponKind } from './types';

export interface CharacterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  weaponBat?: THREE.Group;
  weaponPipe?: THREE.Group;
  slashArc?: THREE.Mesh;
  auraRing?: THREE.Mesh;
  hpBarBg?: THREE.Mesh;
  hpBarFill?: THREE.Mesh;
  flashMaterials: THREE.MeshStandardMaterial[];
  baseEmissives: number[];
}

export interface AnimPoseInput {
  mode:
    | 'idle'
    | 'walk'
    | 'attack1'
    | 'attack2'
    | 'attack3'
    | 'weapon'
    | 'dodge'
    | 'special'
    | 'hurt'
    | 'victory'
    | 'ko'
    | 'telegraph';
  time: number;
  gaitPhase: number;
  actionProgress: number; // 0..1
  speedRatio: number; // 0..1
  flashTimer: number;
}

const SKIN_HERO = 0xd79a72;
const HAIR_DARK = 0x1e1918;

function makeMat(
  color: number,
  roughness = 0.72,
  metalness = 0.05,
  emissive = 0x000000
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    emissive,
  });
}

function addShadows(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

function registerFlash(rig: CharacterRig, mat: THREE.MeshStandardMaterial): void {
  rig.flashMaterials.push(mat);
  rig.baseEmissives.push(mat.emissive.getHex());
}

/**
 * Builds the Main Hero 3D composite character strictly preserving the uploaded reference:
 * Young Middle Eastern man with curly dark hair, full dark beard, recognizable facial structure,
 * warm natural skin tone, iconic teal green T-shirt (or equipped unlockable outfit), dark cargo pants,
 * and crisp white sneakers with dark stripes.
 */
export function buildHeroRig(outfitId: OutfitId, shadowTex: THREE.Texture): CharacterRig {
  const outfit = OUTFITS.find((o) => o.id === outfitId) ?? OUTFITS[0];
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const rig: CharacterRig = {
    root,
    bodyPivot,
    torso: new THREE.Group(),
    head: new THREE.Group(),
    leftArm: new THREE.Group(),
    rightArm: new THREE.Group(),
    leftLeg: new THREE.Group(),
    rightLeg: new THREE.Group(),
    flashMaterials: [],
    baseEmissives: [],
  };

  // Soft radial contact shadow on ground
  const shadowPlane = new THREE.Mesh(
    new THREE.CircleGeometry(0.68, 20),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.02;
  root.add(shadowPlane);

  const skinMat = makeMat(SKIN_HERO, 0.58, 0.02);
  const shirtMat = makeMat(outfit.shirtColor, 0.78, 0.04);
  const sleeveMat = makeMat(outfit.sleeveColor, 0.78, 0.04);
  const pantsMat = makeMat(outfit.pantsColor, 0.85, 0.02);
  const shoeMat = makeMat(0xf4f5f7, 0.42, 0.05);
  const shoeStripeMat = makeMat(0x272a33, 0.5, 0.08);
  const hairMat = makeMat(HAIR_DARK, 0.88, 0.04);
  const beardMat = makeMat(0x211b19, 0.9, 0.02);
  const watchMat = makeMat(0x1f242c, 0.25, 0.65);

  [skinMat, shirtMat, sleeveMat, pantsMat].forEach((m) => registerFlash(rig, m));

  // Torso (broad athletic build matching turnaround sheet)
  rig.torso.position.set(0, 0.92, 0);
  bodyPivot.add(rig.torso);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.62, 0.38), shirtMat);
  chest.position.y = 0.34;
  rig.torso.add(chest);

  // Rounded shoulder cap & collar rib
  const shoulders = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.76, 12), shirtMat);
  shoulders.rotation.z = Math.PI / 2;
  shoulders.position.y = 0.56;
  rig.torso.add(shoulders);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.035, 8, 16), shirtMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.67, 0.01);
  rig.torso.add(collar);

  const waist = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.16, 0.34), pantsMat);
  waist.position.y = 0.02;
  rig.torso.add(waist);

  // Neck + Head
  rig.head.position.set(0, 0.74, 0);
  rig.torso.add(rig.head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.14, 10), skinMat);
  neck.position.y = 0.02;
  rig.head.add(neck);

  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.38), skinMat);
  skull.position.y = 0.24;
  rig.head.add(skull);

  // Sculpted cheekbones / jaw softness + nose
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.11, 0.08), skinMat);
  nose.position.set(0, 0.23, 0.2);
  rig.head.add(nose);

  // Ears
  const earGeo = new THREE.BoxGeometry(0.055, 0.11, 0.08);
  const leftEar = new THREE.Mesh(earGeo, skinMat);
  leftEar.position.set(-0.2, 0.24, 0);
  const rightEar = new THREE.Mesh(earGeo, skinMat);
  rightEar.position.set(0.2, 0.24, 0);
  rig.head.add(leftEar, rightEar);

  // Expressive dark eyes & thick eyebrows
  const eyeWhiteMat = makeMat(0xffffff, 0.2, 0);
  const pupilMat = makeMat(0x141212, 0.15, 0.1);
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.05, 0.025), eyeWhiteMat);
    eye.position.set(sx * 0.095, 0.29, 0.19);
    const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.03), pupilMat);
    pupil.position.set(sx * 0.092, 0.29, 0.198);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.036, 0.04), hairMat);
    brow.position.set(sx * 0.095, 0.345, 0.195);
    brow.rotation.z = sx * -0.07;
    rig.head.add(eye, pupil, brow);
  }

  // Full dark beard & mustache wrapping jawline (signature likeness!)
  const chinBeard = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.15, 0.37), beardMat);
  chinBeard.position.set(0, 0.09, 0.025);
  rig.head.add(chinBeard);

  const jawLeft = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.22), beardMat);
  jawLeft.position.set(-0.185, 0.18, 0.07);
  const jawRight = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.22), beardMat);
  jawRight.position.set(0.185, 0.18, 0.07);
  rig.head.add(jawLeft, jawRight);

  const mustache = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.048, 0.06), beardMat);
  mustache.position.set(0, 0.168, 0.2);
  rig.head.add(mustache);

  // Subtle confident smile beneath mustache
  const smileMat = makeMat(0xb9755a, 0.65, 0);
  const smile = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.024, 0.03), smileMat);
  smile.position.set(0, 0.125, 0.205);
  rig.head.add(smile);

  // Curly dark hair crown (clustered sculpted curls on top & sides)
  const hairBase = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.14, 0.42), hairMat);
  hairBase.position.set(0, 0.45, -0.02);
  rig.head.add(hairBase);

  const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.28, 0.11), hairMat);
  hairBack.position.set(0, 0.31, -0.17);
  rig.head.add(hairBack);

  const curlGeo = new THREE.DodecahedronGeometry(0.088, 0);
  const curlPositions: Array<[number, number, number, number]> = [
    [-0.14, 0.52, 0.1, 1.05],
    [0.0, 0.55, 0.12, 1.12],
    [0.14, 0.52, 0.1, 1.02],
    [-0.17, 0.51, -0.04, 1.0],
    [0.0, 0.56, -0.02, 1.15],
    [0.17, 0.51, -0.04, 1.0],
    [-0.12, 0.5, -0.15, 0.95],
    [0.05, 0.52, -0.15, 1.0],
    [0.15, 0.48, -0.13, 0.92],
  ];
  for (const [cx, cy, cz, cs] of curlPositions) {
    const puff = new THREE.Mesh(curlGeo, hairMat);
    puff.position.set(cx, cy, cz);
    puff.scale.setScalar(cs);
    rig.head.add(puff);
  }

  // Arms (left & right with short sleeves, athletic forearms, watch on left wrist, solid fists)
  for (const side of [-1, 1]) {
    const arm = side === -1 ? rig.leftArm : rig.rightArm;
    arm.position.set(side * 0.46, 0.56, 0);
    rig.torso.add(arm);

    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.115, 0.24, 10), sleeveMat);
    sleeve.position.y = -0.11;
    arm.add(sleeve);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.085, 0.36, 10), skinMat);
    forearm.position.y = -0.37;
    arm.add(forearm);

    if (side === -1) {
      const watch = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.098, 0.06, 10), watchMat);
      watch.position.y = -0.49;
      arm.add(watch);
    }

    const fist = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.17), skinMat);
    fist.position.y = -0.59;
    arm.add(fist);
  }

  // Right-hand temporary weapon meshes (toggled visible when picked up)
  const batGroup = new THREE.Group();
  const batWood = makeMat(0xc88d51, 0.62, 0.05);
  const batGrip = makeMat(0x24262b, 0.85, 0.05);
  const batShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.036, 1.05, 10), batWood);
  batShaft.position.y = 0.48;
  const batHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.045, 0.24, 8), batGrip);
  batHandle.position.y = 0.08;
  batGroup.add(batShaft, batHandle);
  batGroup.position.set(0, -0.58, 0.12);
  batGroup.rotation.x = Math.PI / 2.2;
  batGroup.visible = false;
  rig.rightArm.add(batGroup);
  rig.weaponBat = batGroup;

  const pipeGroup = new THREE.Group();
  const pipeMetal = makeMat(0x94a3b8, 0.26, 0.85);
  const pipeBand = makeMat(0xf59e0b, 0.4, 0.3);
  const pipeBar = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 1.12, 10), pipeMetal);
  pipeBar.position.y = 0.5;
  const pipeCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.12, 10), pipeBand);
  pipeCollar.position.y = 0.94;
  pipeGroup.add(pipeBar, pipeCollar);
  pipeGroup.position.set(0, -0.58, 0.12);
  pipeGroup.rotation.x = Math.PI / 2.2;
  pipeGroup.visible = false;
  rig.rightArm.add(pipeGroup);
  rig.weaponPipe = pipeGroup;

  // Legs (charcoal cargo pants with side pockets + white sneakers with dark stripes)
  for (const side of [-1, 1]) {
    const leg = side === -1 ? rig.leftLeg : rig.rightLeg;
    leg.position.set(side * 0.19, 0.9, 0);
    bodyPivot.add(leg);

    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.44, 0.26), pantsMat);
    thigh.position.y = -0.22;
    leg.add(thigh);

    // Side cargo pocket
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.18), pantsMat);
    pocket.position.set(side * 0.13, -0.27, 0);
    leg.add(pocket);

    const calf = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.36, 0.23), pantsMat);
    calf.position.y = -0.58;
    leg.add(calf);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.38), shoeMat);
    shoe.position.set(0, -0.82, 0.06);
    leg.add(shoe);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.255, 0.06, 0.14), shoeStripeMat);
    stripe.position.set(0, -0.81, 0.02);
    leg.add(stripe);
  }

  // Comic punch slash arc (flashes visible during active strike frames)
  const slashArc = new THREE.Mesh(
    new THREE.RingGeometry(0.75, 1.38, 18, 1, -Math.PI * 0.45, Math.PI * 0.9),
    new THREE.MeshBasicMaterial({
      color: 0xffd166,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    })
  );
  slashArc.rotation.x = -Math.PI / 2;
  slashArc.position.set(0, 1.15, 0.55);
  slashArc.visible = false;
  bodyPivot.add(slashArc);
  rig.slashArc = slashArc;

  // Counter / Special glowing floor ring
  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(0.85, 1.1, 24),
    new THREE.MeshBasicMaterial({
      color: outfit.accentColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.05;
  root.add(auraRing);
  rig.auraRing = auraRing;

  addShadows(bodyPivot);
  return rig;
}

/**
 * Builds stylized 3D enemy models faithfully referencing the uploaded enemy concept sheet:
 * - Runner: Orange hoodie + white stripes, backwards black cap, black face mask, track pants.
 * - Bruiser: Massive shoulders, purple/white varsity jacket, gold chain necklace, dark jeans.
 * - Trickster: Yellow hoodie, spiky brown hair, forehead tech goggles, olive cargos, glowing tablet.
 * - Elite: Tactical dark/crimson street armor + shades.
 * - District Bosses (Ghost, Ninja, Beast, Iron Captain, and Crimson-Suit Crime Boss).
 */
export function buildEnemyRig(
  archetype: EnemyArchetype,
  bossTheme: 'ghost' | 'ninja' | 'beast' | 'iron-captain' | 'the-boss' | 'chase',
  isMiniBoss: boolean,
  shadowTex: THREE.Texture
): CharacterRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const rig: CharacterRig = {
    root,
    bodyPivot,
    torso: new THREE.Group(),
    head: new THREE.Group(),
    leftArm: new THREE.Group(),
    rightArm: new THREE.Group(),
    leftLeg: new THREE.Group(),
    rightLeg: new THREE.Group(),
    flashMaterials: [],
    baseEmissives: [],
  };

  let scale = 1.0;
  let torsoW = 0.64;
  let torsoColor = 0xf97316;
  let sleeveColor = 0xf97316;
  let pantsColor = 0x1f2937;
  let shoeColor = 0xf8fafc;
  let skinColor = 0xd9a07b;

  if (archetype === 'runner') {
    scale = 0.96;
    torsoColor = 0xf97316; // bright orange hoodie
    sleeveColor = 0xf97316;
    pantsColor = 0x1e2430;
    shoeColor = 0xf97316;
  } else if (archetype === 'bruiser') {
    scale = isMiniBoss ? 1.32 : 1.18;
    torsoW = 0.86;
    torsoColor = 0x6d28d9; // purple varsity jacket
    sleeveColor = 0xf1f5f9; // white sleeves
    pantsColor = 0x1e3a5f;
    shoeColor = 0x7c3aed;
  } else if (archetype === 'trickster') {
    scale = 0.94;
    torsoW = 0.56;
    torsoColor = 0xfacc15; // bright yellow hoodie
    sleeveColor = 0xeab308;
    pantsColor = 0x5c5738; // olive cargo pants
    shoeColor = 0x334155;
  } else if (archetype === 'elite') {
    scale = isMiniBoss ? 1.2 : 1.08;
    torsoW = 0.72;
    torsoColor = 0x1e293b;
    sleeveColor = 0xb91c1c;
    pantsColor = 0x0f172a;
    shoeColor = 0xdc2626;
  } else if (archetype === 'boss') {
    scale = 1.48;
    torsoW = 0.92;
    if (bossTheme === 'ghost') {
      torsoColor = 0x2a2f4f;
      sleeveColor = 0x1e223d;
      pantsColor = 0x14172a;
      shoeColor = 0x38bdf8;
      skinColor = 0xe2e8f0;
    } else if (bossTheme === 'ninja') {
      torsoColor = 0x171721;
      sleeveColor = 0x171721;
      pantsColor = 0x0f172a;
      shoeColor = 0xdc2626;
    } else if (bossTheme === 'beast') {
      torsoColor = 0x991b1b;
      sleeveColor = 0xc68b67;
      pantsColor = 0x1f2937;
      shoeColor = 0xf59e0b;
      torsoW = 1.02;
    } else if (bossTheme === 'iron-captain') {
      torsoColor = 0x475569;
      sleeveColor = 0xeab308;
      pantsColor = 0x1e293b;
      shoeColor = 0x94a3b8;
    } else {
      // THE BOSS: Crimson tailored suit, black shirt, gold chain, sunglasses, mustache
      torsoColor = 0x881337;
      sleeveColor = 0x881337;
      pantsColor = 0x70102d;
      shoeColor = 0x18181b;
      skinColor = 0xdca178;
    }
  }

  bodyPivot.scale.setScalar(scale);

  const shadowPlane = new THREE.Mesh(
    new THREE.CircleGeometry(0.68 * scale, 18),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.5,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.02;
  root.add(shadowPlane);

  const skinMat = makeMat(skinColor, 0.62, 0.02);
  const torsoMat = makeMat(torsoColor, archetype === 'boss' && bossTheme === 'iron-captain' ? 0.32 : 0.72, archetype === 'boss' && bossTheme === 'iron-captain' ? 0.7 : 0.08);
  const sleeveMat = makeMat(sleeveColor, 0.68, 0.08);
  const pantsMat = makeMat(pantsColor, 0.82, 0.04);
  const shoeMat = makeMat(shoeColor, 0.45, 0.08);
  const goldMat = makeMat(0xfbbf24, 0.22, 0.88);
  const darkMat = makeMat(0x14171f, 0.5, 0.15);

  [skinMat, torsoMat, sleeveMat, pantsMat].forEach((m) => registerFlash(rig, m));

  // Torso
  rig.torso.position.set(0, 0.92, 0);
  bodyPivot.add(rig.torso);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(torsoW, 0.64, 0.4), torsoMat);
  chest.position.y = 0.34;
  rig.torso.add(chest);

  // Archetype chest accents
  if (archetype === 'bruiser') {
    const whiteFront = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.58, 0.42), makeMat(0xf8fafc, 0.75, 0.02));
    whiteFront.position.y = 0.34;
    rig.torso.add(whiteFront);
    const chain = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.032, 8, 16), goldMat);
    chain.position.set(0, 0.52, 0.19);
    chain.rotation.x = 0.3;
    rig.torso.add(chain);
  } else if (archetype === 'runner') {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.6, 0.42), darkMat);
    stripe.position.y = 0.34;
    rig.torso.add(stripe);
  } else if (archetype === 'trickster') {
    const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.22), darkMat);
    backpack.position.set(0, 0.36, -0.26);
    rig.torso.add(backpack);
  } else if (archetype === 'boss') {
    if (bossTheme === 'the-boss') {
      const blackShirt = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.58, 0.42), darkMat);
      blackShirt.position.y = 0.34;
      rig.torso.add(blackShirt);
      const chain = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.036, 8, 16), goldMat);
      chain.position.set(0, 0.48, 0.2);
      chain.rotation.x = 0.25;
      rig.torso.add(chain);
      const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.43), goldMat);
      buckle.position.y = 0.05;
      rig.torso.add(buckle);
    } else if (bossTheme === 'ghost') {
      const spectralCollar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.52, 0.26, 12, 1, true),
        makeMat(0x5eead4, 0.35, 0.2, 0x0d9488)
      );
      spectralCollar.position.y = 0.62;
      rig.torso.add(spectralCollar);
      const cape = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.9, 0.08), torsoMat);
      cape.position.set(0, 0.15, -0.24);
      cape.rotation.x = 0.14;
      rig.torso.add(cape);
    } else if (bossTheme === 'ninja') {
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.065, 8, 16), makeMat(0xdc2626, 0.65, 0.05));
      scarf.rotation.x = Math.PI / 2;
      scarf.position.y = 0.66;
      rig.torso.add(scarf);
      const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.58, 0.05), makeMat(0xdc2626, 0.65, 0.05));
      scarfTail.position.set(0.14, 0.36, -0.26);
      scarfTail.rotation.x = 0.28;
      rig.torso.add(scarfTail);
    } else if (bossTheme === 'beast') {
      const belt = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.18, 0.44), goldMat);
      belt.position.y = 0.06;
      rig.torso.add(belt);
    } else if (bossTheme === 'iron-captain') {
      const reactor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 0.08, 12),
        makeMat(0x38bdf8, 0.2, 0.3, 0x0284c7)
      );
      reactor.rotation.x = Math.PI / 2;
      reactor.position.set(0, 0.42, 0.21);
      rig.torso.add(reactor);
    }
  }

  // Head
  rig.head.position.set(0, 0.72, 0);
  rig.torso.add(rig.head);

  const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.4, 0.38), skinMat);
  headMesh.position.y = 0.22;
  rig.head.add(headMesh);

  // Archetype headwear & facial signatures
  if (archetype === 'runner') {
    // Backwards black baseball cap + black bandana mask
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.14, 0.41), darkMat);
    cap.position.set(0, 0.41, 0);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.2), darkMat);
    brim.position.set(0, 0.36, -0.24);
    const mask = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.18, 0.24), darkMat);
    mask.position.set(0, 0.13, 0.11);
    rig.head.add(cap, brim, mask);
  } else if (archetype === 'trickster') {
    // Spiky brown hair + cyan tech goggles on forehead
    const spikyHair = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.24, 7), makeMat(0x3b2618, 0.85, 0.04));
    spikyHair.position.set(0, 0.5, -0.02);
    rig.head.add(spikyHair);
    const goggleLensMat = makeMat(0x22d3ee, 0.15, 0.4, 0x0891b2);
    for (const sx of [-1, 1]) {
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.07, 10), goggleLensMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(sx * 0.1, 0.38, 0.2);
      rig.head.add(lens);
    }
  } else if (archetype === 'bruiser') {
    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.4), darkMat);
    hair.position.set(0, 0.43, -0.01);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.06), darkMat);
    brow.position.set(0, 0.31, 0.19);
    rig.head.add(hair, brow);
  } else if (archetype === 'elite') {
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 0.11, 0.12),
      makeMat(0xef4444, 0.18, 0.6, 0x991b1b)
    );
    visor.position.set(0, 0.27, 0.18);
    const helm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.42), darkMat);
    helm.position.set(0, 0.42, 0);
    rig.head.add(visor, helm);
  } else if (archetype === 'boss') {
    if (bossTheme === 'the-boss') {
      const hair = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.14, 0.41), darkMat);
      hair.position.set(0, 0.43, -0.02);
      const shades = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.1, 0.08), makeMat(0x0b0e14, 0.1, 0.7));
      shades.position.set(0, 0.28, 0.19);
      const stache = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 0.08), darkMat);
      stache.position.set(0, 0.16, 0.21);
      rig.head.add(hair, shades, stache);
    } else if (bossTheme === 'ghost') {
      const mask = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.12), makeMat(0xf8fafc, 0.28, 0.1));
      mask.position.set(0, 0.22, 0.16);
      const eyeGlow = makeMat(0x2dd4bf, 0.15, 0.2, 0x14b8a6);
      for (const sx of [-1, 1]) {
        const gEye = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.04), eyeGlow);
        gEye.position.set(sx * 0.09, 0.26, 0.22);
        rig.head.add(gEye);
      }
      const hood = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.46), torsoMat);
      hood.position.set(0, 0.41, -0.02);
      rig.head.add(mask, hood);
    } else if (bossTheme === 'ninja') {
      const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.42, 0.41), darkMat);
      cowl.position.set(0, 0.22, 0);
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.08, 0.43), makeMat(0xdc2626, 0.5, 0.1));
      band.position.set(0, 0.34, 0);
      rig.head.add(cowl, band);
    } else {
      const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.2, 0.44), torsoMat);
      helmet.position.set(0, 0.42, 0);
      const visor = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.1, 0.08),
        makeMat(0xfacc15, 0.15, 0.5, 0xb45309)
      );
      visor.position.set(0, 0.26, 0.2);
      rig.head.add(helmet, visor);
    }
  }

  // Arms
  const armOffset = torsoW * 0.5 + 0.13;
  for (const side of [-1, 1]) {
    const arm = side === -1 ? rig.leftArm : rig.rightArm;
    arm.position.set(side * armOffset, 0.56, 0);
    rig.torso.add(arm);

    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.32, 0.22), sleeveMat);
    upper.position.y = -0.15;
    arm.add(upper);

    const lower = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.3, 0.18),
      archetype === 'bruiser' || archetype === 'boss' ? skinMat : sleeveMat
    );
    lower.position.y = -0.42;
    arm.add(lower);

    const fistSize = archetype === 'bruiser' || archetype === 'boss' ? 0.24 : 0.16;
    const fist = new THREE.Mesh(new THREE.BoxGeometry(fistSize, fistSize, fistSize), skinMat);
    fist.position.y = -0.6;
    arm.add(fist);

    // Trickster holds glowing cyan gadget tablet in right hand
    if (archetype === 'trickster' && side === 1) {
      const tablet = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.28, 0.05),
        makeMat(0x22d3ee, 0.2, 0.3, 0x06b6d4)
      );
      tablet.position.set(0, -0.58, 0.16);
      tablet.rotation.x = -0.5;
      arm.add(tablet);
    }
  }

  // Legs
  for (const side of [-1, 1]) {
    const leg = side === -1 ? rig.leftLeg : rig.rightLeg;
    leg.position.set(side * (torsoW * 0.27), 0.9, 0);
    bodyPivot.add(leg);

    const legMesh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.74, 0.25), pantsMat);
    legMesh.position.y = -0.37;
    leg.add(legMesh);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.38), shoeMat);
    shoe.position.set(0, -0.82, 0.06);
    leg.add(shoe);
  }

  // Overhead compact 3D health bar for non-boss enemies (boss uses the big HUD bar)
  if (archetype !== 'boss') {
    const barW = isMiniBoss ? 1.5 : 1.05;
    const bg = new THREE.Mesh(
      new THREE.PlaneGeometry(barW, 0.15),
      new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide })
    );
    bg.position.set(0, 2.25 * scale, 0);
    root.add(bg);
    rig.hpBarBg = bg;

    const fill = new THREE.Mesh(
      new THREE.PlaneGeometry(barW - 0.06, 0.09),
      new THREE.MeshBasicMaterial({
        color: isMiniBoss ? 0xf59e0b : 0xef4444,
        side: THREE.DoubleSide,
      })
    );
    fill.position.set(0, 2.25 * scale, 0.01);
    root.add(fill);
    rig.hpBarFill = fill;
  }

  addShadows(bodyPivot);
  return rig;
}

export function setHeroWeaponVisual(rig: CharacterRig, weapon: WeaponKind): void {
  if (rig.weaponBat) rig.weaponBat.visible = weapon === 'bat';
  if (rig.weaponPipe) rig.weaponPipe.visible = weapon === 'pipe';
}

export function animateCharacterRig(rig: CharacterRig, input: AnimPoseInput): void {
  const { mode, time, gaitPhase, actionProgress, speedRatio, flashTimer } = input;

  // Hit-flash emissive pulse
  const isFlashing = flashTimer > 0;
  for (let i = 0; i < rig.flashMaterials.length; i++) {
    const mat = rig.flashMaterials[i];
    if (isFlashing) {
      mat.emissive.setHex(0xffffff);
      mat.emissiveIntensity = 0.72;
    } else if (mode === 'telegraph') {
      mat.emissive.setHex(0xef4444);
      mat.emissiveIntensity = 0.35 + Math.sin(time * 28) * 0.25;
    } else {
      mat.emissive.setHex(rig.baseEmissives[i]);
      mat.emissiveIntensity = 0;
    }
  }

  // Reset base transforms smoothly
  rig.bodyPivot.position.y = 0;
  rig.bodyPivot.rotation.set(0, 0, 0);
  rig.torso.rotation.set(0, 0, 0);
  rig.head.rotation.set(0, 0, 0);
  rig.leftArm.rotation.set(0, 0, 0.14);
  rig.rightArm.rotation.set(0, 0, -0.14);
  rig.leftLeg.rotation.set(0, 0, 0);
  rig.rightLeg.rotation.set(0, 0, 0);
  if (rig.slashArc) rig.slashArc.visible = false;

  if (mode === 'ko') {
    const t = Math.min(1, actionProgress);
    rig.bodyPivot.rotation.x = -t * (Math.PI * 0.48);
    rig.bodyPivot.position.y = Math.sin(t * Math.PI) * 0.45 + t * 0.22;
    rig.leftArm.rotation.z = 0.9 * t;
    rig.rightArm.rotation.z = -0.9 * t;
    return;
  }

  if (mode === 'hurt') {
    const snap = Math.sin(actionProgress * Math.PI);
    rig.torso.rotation.x = -0.35 * snap;
    rig.head.rotation.x = -0.25 * snap;
    rig.leftArm.rotation.x = -0.7 * snap;
    rig.rightArm.rotation.x = -0.7 * snap;
    return;
  }

  if (mode === 'victory') {
    const bounce = Math.abs(Math.sin(time * 6.5));
    rig.bodyPivot.position.y = bounce * 0.32;
    rig.leftArm.rotation.x = -2.6 + Math.sin(time * 8) * 0.2;
    rig.rightArm.rotation.x = -2.6 - Math.sin(time * 8) * 0.2;
    rig.leftArm.rotation.z = 0.45;
    rig.rightArm.rotation.z = -0.45;
    return;
  }

  if (mode === 'dodge') {
    const t = Math.min(1, actionProgress);
    rig.bodyPivot.rotation.x = t * Math.PI * 2;
    rig.bodyPivot.position.y = Math.sin(t * Math.PI) * 0.52 + 0.15;
    rig.leftArm.rotation.x = -0.9;
    rig.rightArm.rotation.x = -0.9;
    return;
  }

  if (mode === 'special') {
    const t = Math.min(1, actionProgress);
    const arc = Math.sin(t * Math.PI);
    rig.bodyPivot.position.y = arc * 1.45;
    rig.torso.rotation.y = t * Math.PI * 2;
    rig.leftArm.rotation.x = -1.6;
    rig.rightArm.rotation.x = -1.6;
    rig.leftArm.rotation.z = 0.85;
    rig.rightArm.rotation.z = -0.85;
    return;
  }

  if (mode === 'telegraph') {
    const crouch = 0.22 + Math.sin(time * 20) * 0.04;
    rig.bodyPivot.position.y = -crouch * 0.4;
    rig.torso.rotation.x = 0.35;
    rig.rightArm.rotation.x = -2.25;
    rig.leftArm.rotation.x = -1.7;
    return;
  }

  if (mode === 'attack1' || mode === 'attack2' || mode === 'attack3' || mode === 'weapon') {
    const p = Math.min(1, actionProgress);
    // Windup (0..0.28) -> Active Snap (0.28..0.68) -> Recovery (0.68..1)
    const swing = p < 0.28 ? -p / 0.28 : p < 0.68 ? 1.0 : 1.0 - (p - 0.68) / 0.32;

    if (mode === 'attack1') {
      rig.torso.rotation.y = -0.65 * swing;
      rig.rightArm.rotation.x = -1.65 * Math.max(0, swing) - 0.4;
      rig.leftArm.rotation.x = -0.7;
    } else if (mode === 'attack2') {
      rig.torso.rotation.y = 0.72 * swing;
      rig.leftArm.rotation.x = -1.75 * Math.max(0, swing) - 0.4;
      rig.rightArm.rotation.x = -0.7;
    } else if (mode === 'attack3') {
      // Roundhouse spinning kick finisher!
      rig.bodyPivot.position.y = Math.sin(p * Math.PI) * 0.45;
      rig.torso.rotation.y = p * Math.PI * 2;
      rig.rightLeg.rotation.x = -1.6 * Math.max(0, swing);
      rig.leftArm.rotation.z = 0.85;
      rig.rightArm.rotation.z = -0.85;
    } else {
      // Heavy weapon cleave
      rig.torso.rotation.y = -0.95 * swing;
      rig.rightArm.rotation.x = -2.0 * Math.max(0, swing) - 0.35;
      rig.rightArm.rotation.z = -0.55 * swing;
    }

    if (rig.slashArc && p >= 0.22 && p <= 0.72) {
      rig.slashArc.visible = true;
      rig.slashArc.rotation.z = (p - 0.22) * 3.4 * (mode === 'attack2' ? -1 : 1);
      const mat = rig.slashArc.material as THREE.MeshBasicMaterial;
      mat.color.setHex(mode === 'attack3' || mode === 'weapon' ? 0xff9f1c : 0xffe066);
      mat.opacity = 1 - Math.abs(p - 0.47) * 3.2;
    }
    return;
  }

  if (mode === 'walk') {
    const s = Math.sin(gaitPhase);
    const c = Math.cos(gaitPhase);
    const amp = 0.75 * Math.max(0.35, speedRatio);
    rig.bodyPivot.position.y = Math.abs(c) * 0.12 * speedRatio;
    rig.torso.rotation.x = 0.14 * speedRatio;
    rig.torso.rotation.y = s * 0.12;
    rig.leftLeg.rotation.x = s * amp;
    rig.rightLeg.rotation.x = -s * amp;
    rig.leftArm.rotation.x = -s * amp * 0.85 - 0.25;
    rig.rightArm.rotation.x = s * amp * 0.85 - 0.25;
    return;
  }

  // Idle breathing + boxing ready guard
  const breath = Math.sin(time * 3.2);
  rig.bodyPivot.position.y = breath * 0.03;
  rig.torso.rotation.y = Math.sin(time * 1.4) * 0.06;
  rig.leftArm.rotation.x = -0.55 + breath * 0.05;
  rig.rightArm.rotation.x = -0.62 - breath * 0.05;
  rig.leftArm.rotation.z = 0.22;
  rig.rightArm.rotation.z = -0.22;
}
