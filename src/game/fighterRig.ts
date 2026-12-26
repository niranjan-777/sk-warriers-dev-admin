import * as THREE from 'three';
import { FighterAnimState, FighterConfig } from '../types';
import { getFabricBumpTexture, getFaceTexture } from './textures';
import { buildWeaponMeshes, WeaponBuildResult } from './weapons';

export interface FighterRigHandles {
  root: THREE.Group;
  pelvis: THREE.Group;
  spine: THREE.Group;
  chest: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  headMesh: THREE.Mesh;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  leftHand: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  rightHand: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  leftFoot: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  rightFoot: THREE.Group;
  eyeGlowL: THREE.Mesh;
  eyeGlowR: THREE.Mesh;
  auraRing: THREE.Mesh;
  auraRing2: THREE.Mesh;
  weapon: WeaponBuildResult;
  materialsToFlash: THREE.MeshStandardMaterial[];
  faceMaterial: THREE.MeshStandardMaterial;
}

/**
 * Builds a stylized-real articulated 3D human fighter (Male or Female anatomy)
 * with realistic PBR materials (skin, fabric bump weave, metallic accents, sneakers,
 * ID lanyard, hair, and glowing 440V Surge eye/aura nodes). No flat primitives or cel outlines.
 */
export function buildStylizedFighterRig(config: FighterConfig): FighterRigHandles {
  const isFemale = config.gender === 'female';
  const fabricBump = getFabricBumpTexture();

  const skinMat = new THREE.MeshStandardMaterial({
    color: config.outfit.skinColor,
    roughness: 0.62,
    metalness: 0.04,
  });

  const faceTex = getFaceTexture(config.outfit.skinColor);
  const faceMaterial = new THREE.MeshStandardMaterial({
    map: faceTex,
    roughness: 0.58,
    metalness: 0.04,
  });

  const primaryMat = new THREE.MeshStandardMaterial({
    color: config.outfit.primaryColor,
    bumpMap: fabricBump,
    bumpScale: 0.012,
    roughness: 0.68,
    metalness: 0.08,
  });

  const secondaryMat = new THREE.MeshStandardMaterial({
    color: config.outfit.secondaryColor,
    bumpMap: fabricBump,
    bumpScale: 0.01,
    roughness: 0.55,
    metalness: 0.14,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: config.outfit.accentColor,
    emissive: new THREE.Color(config.arcColor),
    emissiveIntensity: 0.65,
    roughness: 0.35,
    metalness: 0.25,
  });

  const pantMat = new THREE.MeshStandardMaterial({
    color: config.outfit.pantColor,
    bumpMap: fabricBump,
    bumpScale: 0.016,
    roughness: 0.78,
    metalness: 0.04,
  });

  const shoeMat = new THREE.MeshStandardMaterial({
    color: config.outfit.shoeColor,
    roughness: 0.42,
    metalness: 0.12,
  });

  const hairMat = new THREE.MeshStandardMaterial({
    color: config.outfit.hairColor,
    roughness: 0.52,
    metalness: 0.18,
  });

  const eyeGlowMat = new THREE.MeshStandardMaterial({
    color: config.arcColor,
    emissive: new THREE.Color(config.arcColor),
    emissiveIntensity: 0,
    transparent: true,
    opacity: 0,
  });

  const materialsToFlash = [primaryMat, secondaryMat, skinMat, pantMat];

  // Proportions tuned for PUBG/Fortnite stylized-real heroic silhouette (~1.85m tall)
  const shoulderW = isFemale ? 0.195 : 0.245;
  const hipW = isFemale ? 0.112 : 0.105;
  const torsoW = isFemale ? 0.155 : 0.195;
  const armR = isFemale ? 0.046 : 0.056;
  const thighR = isFemale ? 0.068 : 0.072;

  const root = new THREE.Group();

  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.94, 0);
  root.add(pelvis);

  // Pelvis / belt
  const hipMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(torsoW * 0.88, hipW * 1.45, 0.2, 16),
    pantMat
  );
  hipMesh.scale.set(1.06, 1, 0.72);
  hipMesh.castShadow = true;
  pelvis.add(hipMesh);

  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(torsoW * 0.9, torsoW * 0.9, 0.055, 16),
    secondaryMat
  );
  belt.scale.set(1.07, 1, 0.74);
  belt.position.y = 0.085;
  pelvis.add(belt);

  const spine = new THREE.Group();
  spine.position.set(0, 0.12, 0);
  pelvis.add(spine);

  const waist = new THREE.Mesh(
    new THREE.CylinderGeometry(torsoW * 0.95, torsoW * 0.82, 0.22, 16),
    primaryMat
  );
  waist.scale.set(1.02, 1, 0.72);
  waist.position.y = 0.11;
  waist.castShadow = true;
  spine.add(waist);

  const chest = new THREE.Group();
  chest.position.set(0, 0.23, 0);
  spine.add(chest);

  const chestMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(shoulderW * 0.96, torsoW * 0.95, 0.34, 18),
    primaryMat
  );
  chestMesh.scale.set(1.02, 1, 0.72);
  chestMesh.position.y = 0.17;
  chestMesh.castShadow = true;
  chest.add(chestMesh);

  // Athletic varsity/engineering jacket lapels & stripes
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.11, 0.032, 10, 18),
    secondaryMat
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.33, 0.01);
  chest.add(collar);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.32, 0.02), accentMat);
  stripe.position.set(0, 0.17, 0.145);
  chest.add(stripe);

  // Campus ID lanyard + badge
  const badge = new THREE.Mesh(
    new THREE.BoxGeometry(0.072, 0.1, 0.012),
    new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.3 })
  );
  badge.position.set(0.07, 0.15, 0.155);
  badge.rotation.z = 0.1;
  chest.add(badge);

  // Shoulder pads / athletic trim
  for (const s of [-1, 1]) {
    const pad = new THREE.Mesh(new THREE.SphereGeometry(armR * 1.45, 14, 12), secondaryMat);
    pad.position.set(s * shoulderW, 0.29, 0);
    pad.scale.set(1.15, 0.9, 1);
    pad.castShadow = true;
    chest.add(pad);
  }

  // Neck & Head
  const neck = new THREE.Group();
  neck.position.set(0, 0.35, 0);
  chest.add(neck);

  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.066, 0.12, 12), skinMat);
  neckMesh.position.y = 0.05;
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.position.set(0, 0.19, 0);
  neck.add(head);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.132, 24, 20), faceMaterial);
  headMesh.scale.set(0.92, 1.08, 0.98);
  // Rotate sphere so face texture center faces +Z
  headMesh.rotation.y = -Math.PI / 2;
  headMesh.castShadow = true;
  head.add(headMesh);

  // Subtle nose & ears for crisp side-view silhouette
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.055, 8), skinMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, -0.01, 0.132);
  head.add(nose);

  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 10), skinMat);
    ear.scale.set(0.5, 1.1, 0.85);
    ear.position.set(s * 0.122, -0.005, 0);
    head.add(ear);
  }

  // Glowing 440V surge eyes (visible when surge == 100%)
  const eyeGlowL = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), eyeGlowMat);
  eyeGlowL.scale.set(1.25, 0.55, 0.45);
  eyeGlowL.position.set(-0.044, 0.016, 0.116);
  const eyeGlowR = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), eyeGlowMat);
  eyeGlowR.scale.set(1.25, 0.55, 0.45);
  eyeGlowR.position.set(0.044, 0.016, 0.116);
  head.add(eyeGlowL, eyeGlowR);

  // Hair geometry tailored for Male vs Female
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.138, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat
  );
  hairCap.scale.set(0.96, 1.08, 1.02);
  hairCap.position.set(0, 0.022, -0.012);
  hairCap.castShadow = true;
  head.add(hairCap);

  if (isFemale) {
    // Stylized-real high ponytail + side bangs
    const pony = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.22, 8, 12), hairMat);
    pony.position.set(0, -0.02, -0.15);
    pony.rotation.x = 0.35;
    pony.castShadow = true;
    head.add(pony);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.014, 8, 14), secondaryMat);
    band.position.set(0, 0.075, -0.125);
    head.add(band);
  } else {
    // Textured spiked front quiff
    for (let i = -1; i <= 1; i++) {
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.085, 8), hairMat);
      tuft.position.set(i * 0.036, 0.145, 0.045);
      tuft.rotation.x = 0.55;
      head.add(tuft);
    }
  }

  // ---- Arms ----
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * shoulderW, 0.28, 0);
    chest.add(shoulder);

    const upper = new THREE.Mesh(
      new THREE.CapsuleGeometry(armR, 0.2, 8, 12),
      primaryMat
    );
    upper.position.y = -0.14;
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.28, 0);
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(
      new THREE.CapsuleGeometry(armR * 0.84, 0.19, 8, 12),
      skinMat
    );
    forearm.position.y = -0.13;
    forearm.castShadow = true;
    elbow.add(forearm);

    const hand = new THREE.Group();
    hand.position.set(0, -0.27, 0);
    elbow.add(hand);

    const fist = new THREE.Mesh(
      new THREE.BoxGeometry(armR * 1.45, armR * 1.5, armR * 1.45),
      skinMat
    );
    fist.castShadow = true;
    hand.add(fist);

    return { shoulder, elbow, hand };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // ---- Legs ----
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * hipW, -0.05, 0);
    pelvis.add(hip);

    const thigh = new THREE.Mesh(
      new THREE.CapsuleGeometry(thighR, 0.3, 8, 14),
      pantMat
    );
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.42, 0);
    hip.add(knee);

    const shin = new THREE.Mesh(
      new THREE.CapsuleGeometry(thighR * 0.78, 0.3, 8, 14),
      pantMat
    );
    shin.position.y = -0.2;
    shin.castShadow = true;
    knee.add(shin);

    const foot = new THREE.Group();
    foot.position.set(0, -0.41, 0.035);
    knee.add(foot);

    const sneaker = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.09, 0.25), shoeMat);
    sneaker.position.set(0, -0.015, 0.03);
    sneaker.castShadow = true;
    foot.add(sneaker);

    const sole = new THREE.Mesh(
      new THREE.BoxGeometry(0.122, 0.025, 0.265),
      new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.9 })
    );
    sole.position.set(0, -0.055, 0.03);
    foot.add(sole);

    return { hip, knee, foot };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // ---- Attach 3D Electrical Lab Weapons to hand bones ----
  const weapon = buildWeaponMeshes(config.weaponId, config.arcColor);
  rightArm.hand.add(weapon.rightHandGroup);
  leftArm.hand.add(weapon.leftHandGroup);

  // ---- 440V Full Surge Aura Rings ----
  const auraMat = new THREE.MeshStandardMaterial({
    color: config.arcColor,
    emissive: new THREE.Color(config.arcColor),
    emissiveIntensity: 3.2,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const auraRing = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.018, 10, 36), auraMat);
  auraRing.rotation.x = Math.PI / 2;
  auraRing.position.y = 0.08;
  root.add(auraRing);

  const auraRing2 = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.014, 8, 32), auraMat);
  auraRing2.position.y = 1.05;
  root.add(auraRing2);

  return {
    root,
    pelvis,
    spine,
    chest,
    neck,
    head,
    headMesh,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    leftHand: leftArm.hand,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    rightHand: rightArm.hand,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    leftFoot: leftLeg.foot,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    rightFoot: rightLeg.foot,
    eyeGlowL,
    eyeGlowR,
    auraRing,
    auraRing2,
    weapon,
    materialsToFlash,
    faceMaterial,
  };
}

function damp(curr: number, target: number, lambda: number, dt: number): number {
  return THREE.MathUtils.lerp(curr, target, 1 - Math.exp(-lambda * dt));
}

/**
 * Smooth skeletal pose blending for all 11 animation states at 60fps.
 */
export function updateRigAnimation(
  rig: FighterRigHandles,
  state: FighterAnimState,
  t: number,
  dt: number,
  auraActive: boolean,
  hitFlash: number
) {
  const speed = state === 'hit' || state === 'light_attack' || state === 'dash' ? 22 : 14;

  // Default target joint angles (combat orthodox stance!)
  let pelvisY = 0.94;
  let pelvisRx = 0;
  let pelvisRy = 0.35;
  let pelvisRz = 0;
  let chestRx = 0.08;
  let chestRy = -0.22;
  let lShX = -0.85;
  let lShZ = -0.25;
  let lElX = -1.35;
  let rShX = -0.7;
  let rShZ = 0.25;
  let rElX = -1.15;
  let lHipX = -0.2;
  let lKneeX = 0.28;
  let rHipX = 0.22;
  let rKneeX = 0.22;

  if (state === 'idle') {
    const b = Math.sin(t * 3.8);
    pelvisY = 0.93 + b * 0.024;
    chestRx = 0.06 + b * 0.025;
    lShX = -0.9 + b * 0.08;
    rShX = -0.75 - b * 0.08;
  } else if (state === 'walk') {
    const w = Math.sin(t * 10.5);
    pelvisY = 0.93 + Math.abs(w) * 0.035;
    chestRx = 0.16;
    pelvisRy = 0.25 + w * 0.08;
    lHipX = w * 0.58;
    lKneeX = Math.max(0.1, -w * 0.48 + 0.22);
    rHipX = -w * 0.58;
    rKneeX = Math.max(0.1, w * 0.48 + 0.22);
    lShX = -0.8 - w * 0.35;
    rShX = -0.68 + w * 0.35;
  } else if (state === 'dash') {
    pelvisY = 0.86;
    chestRx = 0.48;
    lShX = 0.45;
    rShX = 0.35;
    lElX = -0.45;
    rElX = -0.45;
    lHipX = -0.65;
    lKneeX = 0.72;
    rHipX = 0.58;
    rKneeX = 0.28;
  } else if (state === 'jump') {
    pelvisY = 0.98;
    chestRx = 0.14;
    lHipX = -0.62;
    lKneeX = 0.88;
    rHipX = -0.25;
    rKneeX = 0.52;
    lShX = -1.2;
    rShX = -1.0;
  } else if (state === 'block') {
    pelvisY = 0.86;
    chestRx = 0.18;
    pelvisRy = 0.1;
    chestRy = -0.15;
    lShX = -1.45;
    lShZ = 0.32;
    lElX = -1.4;
    rShX = -1.35;
    rShZ = -0.24;
    rElX = -1.45;
    lHipX = -0.35;
    lKneeX = 0.52;
    rHipX = 0.28;
    rKneeX = 0.38;
  } else if (state === 'light_attack') {
    const swing = Math.sin(t * 24);
    pelvisY = 0.92;
    chestRy = 0.58;
    rShX = -1.62 + swing * 0.22;
    rShZ = 0.12;
    rElX = -0.18;
    lShX = -0.5;
    lElX = -1.55;
    lHipX = -0.32;
    rHipX = 0.32;
  } else if (state === 'heavy_attack') {
    const s = Math.sin(t * 14);
    pelvisY = 0.88;
    chestRx = 0.24;
    chestRy = s > 0 ? 0.85 : -0.65;
    rShX = -1.78 + s * 0.45;
    rShZ = 0.45;
    rElX = -0.28;
    lShX = -1.25;
    lElX = -0.9;
    lHipX = -0.45;
    lKneeX = 0.55;
    rHipX = 0.42;
  } else if (state === 'special') {
    // High-voltage "Lab Viva Panic" spinning flurry!
    const f = t * 28;
    pelvisY = 0.98 + Math.sin(f * 0.5) * 0.08;
    pelvisRy = (f * 0.45) % (Math.PI * 2);
    chestRx = 0.18;
    rShX = -1.72 + Math.sin(f) * 0.55;
    lShX = -1.72 + Math.cos(f) * 0.55;
    rElX = -0.22;
    lElX = -0.22;
    lHipX = -0.35;
    rHipX = -0.35;
    lKneeX = 0.5;
    rKneeX = 0.5;
  } else if (state === 'hit') {
    pelvisY = 0.9;
    chestRx = -0.42;
    chestRy = -0.28;
    lShX = -0.35;
    rShX = -0.25;
    lElX = -0.4;
    rElX = -0.4;
    lHipX = -0.18;
    rHipX = 0.3;
  } else if (state === 'ko') {
    // Dramatic grounded knockdown pose
    pelvisY = 0.19;
    pelvisRx = -Math.PI * 0.48;
    pelvisRy = 0;
    pelvisRz = 0.15;
    chestRx = 0.08;
    lShX = -0.4;
    lShZ = -0.95;
    lElX = -0.2;
    rShX = -0.25;
    rShZ = 0.85;
    rElX = -0.35;
    lHipX = 0.12;
    lKneeX = 0.32;
    rHipX = -0.18;
    rKneeX = 0.42;
  } else if (state === 'victory') {
    const p = Math.sin(t * 6.5);
    pelvisY = 0.95 + Math.abs(p) * 0.03;
    pelvisRy = 0;
    chestRy = 0.12;
    chestRx = -0.06;
    rShX = -2.65 + p * 0.14;
    rShZ = 0.32;
    rElX = -0.35;
    lShX = -0.85;
    lShZ = -0.42;
    lElX = -1.1;
  }

  rig.pelvis.position.y = damp(rig.pelvis.position.y, pelvisY, speed, dt);
  rig.pelvis.rotation.x = damp(rig.pelvis.rotation.x, pelvisRx, speed, dt);
  rig.pelvis.rotation.y = damp(rig.pelvis.rotation.y, pelvisRy, speed, dt);
  rig.pelvis.rotation.z = damp(rig.pelvis.rotation.z, pelvisRz, speed, dt);
  rig.chest.rotation.x = damp(rig.chest.rotation.x, chestRx, speed, dt);
  rig.chest.rotation.y = damp(rig.chest.rotation.y, chestRy, speed, dt);

  rig.leftShoulder.rotation.x = damp(rig.leftShoulder.rotation.x, lShX, speed, dt);
  rig.leftShoulder.rotation.z = damp(rig.leftShoulder.rotation.z, lShZ, speed, dt);
  rig.leftElbow.rotation.x = damp(rig.leftElbow.rotation.x, lElX, speed, dt);
  rig.rightShoulder.rotation.x = damp(rig.rightShoulder.rotation.x, rShX, speed, dt);
  rig.rightShoulder.rotation.z = damp(rig.rightShoulder.rotation.z, rShZ, speed, dt);
  rig.rightElbow.rotation.x = damp(rig.rightElbow.rotation.x, rElX, speed, dt);

  rig.leftHip.rotation.x = damp(rig.leftHip.rotation.x, lHipX, speed, dt);
  rig.leftKnee.rotation.x = damp(rig.leftKnee.rotation.x, lKneeX, speed, dt);
  rig.rightHip.rotation.x = damp(rig.rightHip.rotation.x, rHipX, speed, dt);
  rig.rightKnee.rotation.x = damp(rig.rightKnee.rotation.x, rKneeX, speed, dt);

  // Spin emissive weapon rings/coils
  for (let i = 0; i < rig.weapon.animatedParts.length; i++) {
    rig.weapon.animatedParts[i].rotation.z += dt * (auraActive ? 9 : 3.2);
  }

  // 440V Surge glowing eyes & rings
  const eyeMat = rig.eyeGlowL.material as THREE.MeshStandardMaterial;
  const targetEyeOp = auraActive || state === 'special' ? 1 : 0;
  eyeMat.opacity = damp(eyeMat.opacity, targetEyeOp, 10, dt);
  eyeMat.emissiveIntensity = auraActive || state === 'special' ? 4.2 : 0;

  const auraMat = rig.auraRing.material as THREE.MeshStandardMaterial;
  const targetAuraOp = state === 'special' ? 0.92 : auraActive ? 0.62 : 0;
  auraMat.opacity = damp(auraMat.opacity, targetAuraOp, 9, dt);
  rig.auraRing.rotation.z += dt * 4.5;
  rig.auraRing2.rotation.y += dt * 5.2;
  rig.auraRing2.rotation.x = Math.sin(t * 5) * 0.6;
  const scalePulse = auraActive ? 1 + Math.sin(t * 14) * 0.12 : 0.85;
  rig.auraRing.scale.setScalar(state === 'special' ? 1.45 : scalePulse);

  // Impact white/electric hit flash
  for (const m of rig.materialsToFlash) {
    if (hitFlash > 0) {
      m.emissive.set('#ffffff');
      m.emissiveIntensity = Math.min(1.6, hitFlash * 6);
    } else {
      m.emissive.set('#000000');
      m.emissiveIntensity = 0;
    }
  }
}
