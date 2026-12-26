import * as THREE from 'three';
import { FighterAnimState } from '../types';

export interface BoneEntry {
  bone: THREE.Object3D;
  restLocalQuat: THREE.Quaternion;
  restWorld: THREE.Quaternion;
  restWorldInv: THREE.Quaternion;
}

export interface HumanoidRigMap {
  hips?: BoneEntry;
  hipsRestY: number;
  spine?: BoneEntry;
  chest?: BoneEntry;
  neck?: BoneEntry;
  head?: BoneEntry;
  leftShoulder?: BoneEntry;
  leftArm?: BoneEntry;
  leftForeArm?: BoneEntry;
  leftHand?: BoneEntry;
  rightShoulder?: BoneEntry;
  rightArm?: BoneEntry;
  rightForeArm?: BoneEntry;
  rightHand?: BoneEntry;
  leftUpLeg?: BoneEntry;
  leftLeg?: BoneEntry;
  leftFoot?: BoneEntry;
  rightUpLeg?: BoneEntry;
  rightLeg?: BoneEntry;
  rightFoot?: BoneEntry;
  /** Automatically measured bind-pose arm drop angle (0 = T-pose, ~0.75 = A-pose) */
  leftArmRestDrop: number;
  rightArmRestDrop: number;
  boneCount: number;
}

function normalizeBoneName(name: string): string {
  return name
    .toLowerCase()
    .replace(/^mixamorig[:_]?/, '')
    .replace(/^armature[:_./|]?/, '')
    .replace(/^cc_base_/, '')
    .replace(/[^a-z0-9]/g, '');
}

function makeEntry(bone: THREE.Object3D): BoneEntry {
  const restWorld = new THREE.Quaternion();
  bone.getWorldQuaternion(restWorld);
  return {
    bone,
    restLocalQuat: bone.quaternion.clone(),
    restWorld,
    restWorldInv: restWorld.clone().invert(),
  };
}

function measureArmDrop(arm?: THREE.Object3D, foreArm?: THREE.Object3D): number {
  if (!arm || !foreArm) return 0;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  arm.getWorldPosition(a);
  foreArm.getWorldPosition(b);
  const dir = b.sub(a).normalize();
  // Angle downward from horizontal (+X/-X plane): 0 in T-pose, ~0.78 in 45-deg A-pose
  return Math.max(0, Math.atan2(-dir.y, Math.abs(dir.x)));
}

/**
 * Discovers standard humanoid bones across Mixamo, Avaturn, ReadyPlayerMe,
 * Blender, Tripo, and Meshy rigs, and records exact bind-pose quaternions so
 * procedural fighting animations work cleanly regardless of bone roll axes.
 */
export function buildHumanoidRigMap(root: THREE.Object3D): HumanoidRigMap | null {
  root.updateMatrixWorld(true);

  const bones: THREE.Object3D[] = [];
  root.traverse((obj) => {
    const isBone =
      (obj as THREE.Bone).isBone ||
      obj.type === 'Bone' ||
      /hips|spine|neck|head|arm|forearm|hand|upleg|thigh|leg|calf|foot/i.test(obj.name);
    if (isBone && obj.name) {
      bones.push(obj);
    }
  });

  const find = (...candidates: string[]): THREE.Object3D | undefined => {
    for (const c of candidates) {
      const target = normalizeBoneName(c);
      const exact = bones.find((b) => normalizeBoneName(b.name) === target);
      if (exact) return exact;
    }
    for (const c of candidates) {
      const target = normalizeBoneName(c);
      const partial = bones.find((b) => {
        const n = normalizeBoneName(b.name);
        return n.endsWith(target) && !/twist|roll|end|thumb|index|middle|ring|pinky/.test(n);
      });
      if (partial) return partial;
    }
    return undefined;
  };

  const hipsObj = find('Hips', 'Pelvis', 'Hip', 'Root_Hips');
  const spineObj = find('Spine', 'Spine1', 'LowerBack');
  const chestObj = find('Spine2', 'Spine1', 'Chest', 'UpperChest');
  const neckObj = find('Neck', 'Neck1');
  const headObj = find('Head');

  const lShObj = find('LeftShoulder', 'ClavicleL', 'L_Shoulder');
  const lArmObj = find('LeftArm', 'LeftUpperArm', 'UpperArmL', 'L_UpperArm');
  const lForeObj = find('LeftForeArm', 'LeftLowerArm', 'LowerArmL', 'L_Forearm');
  const lHandObj = find('LeftHand', 'HandL', 'L_Hand');

  const rShObj = find('RightShoulder', 'ClavicleR', 'R_Shoulder');
  const rArmObj = find('RightArm', 'RightUpperArm', 'UpperArmR', 'R_UpperArm');
  const rForeObj = find('RightForeArm', 'RightLowerArm', 'LowerArmR', 'R_Forearm');
  const rHandObj = find('RightHand', 'HandR', 'R_Hand');

  const lUpLegObj = find('LeftUpLeg', 'LeftThigh', 'ThighL', 'L_Thigh');
  const lLegObj = find('LeftLeg', 'LeftCalf', 'LeftShin', 'CalfL', 'L_Calf');
  const lFootObj = find('LeftFoot', 'FootL', 'L_Foot');

  const rUpLegObj = find('RightUpLeg', 'RightThigh', 'ThighR', 'R_Thigh');
  const rLegObj = find('RightLeg', 'RightCalf', 'RightShin', 'CalfR', 'R_Calf');
  const rFootObj = find('RightFoot', 'FootR', 'R_Foot');

  const entries = [
    hipsObj,
    spineObj,
    chestObj,
    neckObj,
    headObj,
    lArmObj,
    lForeObj,
    rArmObj,
    rForeObj,
    lUpLegObj,
    lLegObj,
    rUpLegObj,
    rLegObj,
  ].filter(Boolean);

  if (entries.length < 4) {
    return null;
  }

  return {
    hips: hipsObj ? makeEntry(hipsObj) : undefined,
    hipsRestY: hipsObj ? hipsObj.position.y : 0,
    spine: spineObj ? makeEntry(spineObj) : undefined,
    chest: chestObj && chestObj !== spineObj ? makeEntry(chestObj) : undefined,
    neck: neckObj ? makeEntry(neckObj) : undefined,
    head: headObj ? makeEntry(headObj) : undefined,
    leftShoulder: lShObj ? makeEntry(lShObj) : undefined,
    leftArm: lArmObj ? makeEntry(lArmObj) : undefined,
    leftForeArm: lForeObj ? makeEntry(lForeObj) : undefined,
    leftHand: lHandObj ? makeEntry(lHandObj) : undefined,
    rightShoulder: rShObj ? makeEntry(rShObj) : undefined,
    rightArm: rArmObj ? makeEntry(rArmObj) : undefined,
    rightForeArm: rForeObj ? makeEntry(rForeObj) : undefined,
    rightHand: rHandObj ? makeEntry(rHandObj) : undefined,
    leftUpLeg: lUpLegObj ? makeEntry(lUpLegObj) : undefined,
    leftLeg: lLegObj ? makeEntry(lLegObj) : undefined,
    leftFoot: lFootObj ? makeEntry(lFootObj) : undefined,
    rightUpLeg: rUpLegObj ? makeEntry(rUpLegObj) : undefined,
    rightLeg: rLegObj ? makeEntry(rLegObj) : undefined,
    rightFoot: rFootObj ? makeEntry(rFootObj) : undefined,
    leftArmRestDrop: measureArmDrop(lArmObj, lForeObj),
    rightArmRestDrop: measureArmDrop(rArmObj, rForeObj),
    boneCount: entries.length,
  };
}

const _tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _tmpCharQ = new THREE.Quaternion();
const _tmpLocalQ = new THREE.Quaternion();

/**
 * Applies a character-space delta rotation (character facing +Z, +Y up, +X left):
 *  - rx: pitch (spine: +fwd / -back; limbs hanging down: -fwd / +back)
 *  - ry: yaw   (+turn left / -turn right)
 *  - rz: roll  (LeftArm: -down / +up; RightArm: +down / -up)
 */
function rotateChar(
  entry: BoneEntry | undefined,
  rx: number,
  ry: number,
  rz: number,
  alpha: number
) {
  if (!entry) return;
  _tmpEuler.set(rx, ry, rz, 'YXZ');
  _tmpCharQ.setFromEuler(_tmpEuler);
  _tmpLocalQ
    .copy(entry.restLocalQuat)
    .multiply(entry.restWorldInv)
    .multiply(_tmpCharQ)
    .multiply(entry.restWorld);
  entry.bone.quaternion.slerp(_tmpLocalQ, alpha);
}

/**
 * Drives real skeletal bone animations (11 fighting states) on any uploaded
 * Mixamo / Avaturn / ReadyPlayerMe / Blender humanoid `.fbx` or `.glb` model!
 */
export function updateHumanoidAnimation(
  map: HumanoidRigMap,
  sceneRoot: THREE.Object3D,
  state: FighterAnimState,
  t: number,
  dt: number
) {
  const lambda =
    state === 'hit' || state === 'light_attack' || state === 'dash' || state === 'special'
      ? 18
      : 11;
  const alpha = 1 - Math.exp(-lambda * Math.min(0.05, dt));

  // How much extra downward Z rotation brings each arm from T/A-pose into athletic guard
  const lBaseDrop = Math.max(0.15, 1.32 - map.leftArmRestDrop);
  const rBaseDrop = Math.max(0.15, 1.32 - map.rightArmRestDrop);

  // Target character-space Euler angles
  let rootYOffset = 0;
  let rootRx = 0;

  let hipsRx = 0;
  let hipsRy = 0.25;
  let spineRx = 0.08;
  let spineRy = -0.15;
  let headRx = -0.05;
  let headRy = -0.12;

  // Arms in character-space from rest bind pose
  let lArmX = -0.58;
  let lArmZ = -lBaseDrop + 0.14;
  let lForeX = -1.25;
  let lForeY = 0;

  let rArmX = -0.45;
  let rArmZ = rBaseDrop - 0.14;
  let rForeX = -1.15;
  let rForeY = 0;

  // Legs
  let lUpX = -0.18;
  let lKneeX = 0.28;
  let rUpX = 0.18;
  let rKneeX = 0.24;

  if (state === 'idle') {
    const b = Math.sin(t * 3.6);
    rootYOffset = b * 0.018;
    spineRx = 0.06 + b * 0.03;
    lArmX = -0.62 + b * 0.07;
    rArmX = -0.48 - b * 0.07;
    lForeX = -1.32 + b * 0.05;
    rForeX = -1.2 - b * 0.05;
    lUpX = -0.18;
    lKneeX = 0.26 + b * 0.03;
    rUpX = 0.18;
    rKneeX = 0.22 - b * 0.03;
  } else if (state === 'walk') {
    const w = Math.sin(t * 10.2);
    rootYOffset = Math.abs(w) * 0.038;
    hipsRy = w * 0.14;
    spineRx = 0.14;
    spineRy = -w * 0.2;
    lUpX = -w * 0.56;
    lKneeX = Math.max(0.08, w * 0.58 + 0.18);
    rUpX = w * 0.56;
    rKneeX = Math.max(0.08, -w * 0.58 + 0.18);
    lArmX = w * 0.45 - 0.45;
    lForeX = -1.15;
    rArmX = -w * 0.45 - 0.45;
    rForeX = -1.15;
  } else if (state === 'dash') {
    const s = Math.sin(t * 18);
    rootYOffset = -0.04 + Math.abs(s) * 0.04;
    hipsRy = 0;
    spineRx = 0.46;
    headRx = -0.35;
    headRy = 0;
    lArmX = 0.55;
    lArmZ = -lBaseDrop + 0.08;
    lForeX = -0.5;
    rArmX = 0.45;
    rArmZ = rBaseDrop - 0.08;
    rForeX = -0.5;
    lUpX = -0.68;
    lKneeX = 0.72;
    rUpX = 0.55;
    rKneeX = 0.25;
  } else if (state === 'jump') {
    rootYOffset = 0.06;
    hipsRy = 0.1;
    spineRx = 0.12;
    lArmX = -1.05;
    rArmX = -0.95;
    lForeX = -0.8;
    rForeX = -0.8;
    lUpX = -0.78;
    lKneeX = 1.05;
    rUpX = -0.32;
    rKneeX = 0.65;
  } else if (state === 'block') {
    rootYOffset = -0.06;
    hipsRy = 0.12;
    spineRx = 0.18;
    lArmX = -1.25;
    lArmZ = -lBaseDrop + 0.35;
    lForeX = -1.45;
    lForeY = -0.45;
    rArmX = -1.22;
    rArmZ = rBaseDrop - 0.35;
    rForeX = -1.48;
    rForeY = 0.45;
    lUpX = -0.32;
    lKneeX = 0.52;
    rUpX = 0.24;
    rKneeX = 0.38;
  } else if (state === 'light_attack') {
    const p = 0.5 + 0.5 * Math.sin(t * 22);
    hipsRy = -0.25 + p * 0.4;
    spineRx = 0.16;
    spineRy = 0.35 + p * 0.3;
    headRy = -0.28;
    rArmX = -1.52 - p * 0.16;
    rArmZ = rBaseDrop - 0.18;
    rForeX = -0.18 + p * 0.12;
    lArmX = -0.6;
    lForeX = -1.5;
    lUpX = -0.32;
    lKneeX = 0.4;
    rUpX = 0.3;
    rKneeX = 0.2;
  } else if (state === 'heavy_attack') {
    const s = Math.sin(t * 14);
    rootYOffset = -0.04;
    hipsRy = s * 0.35;
    spineRx = 0.25;
    spineRy = s > 0 ? 0.72 : -0.58;
    headRy = -spineRy * 0.5;
    rArmX = -1.68 + s * 0.38;
    rArmZ = rBaseDrop * 0.35;
    rForeX = -0.25;
    lArmX = -1.15;
    lForeX = -0.85;
    lUpX = -0.46;
    lKneeX = 0.58;
    rUpX = 0.42;
    rKneeX = 0.26;
  } else if (state === 'special') {
    // High-voltage "Lab Viva Panic" barrage flurry!
    const f = t * 24;
    rootYOffset = 0.08 + Math.sin(f * 0.45) * 0.07;
    hipsRy = Math.sin(f * 0.5) * 0.65;
    spineRx = 0.2;
    spineRy = Math.cos(f * 0.5) * 0.4;
    rArmX = -1.55 + Math.sin(f) * 0.42;
    rArmZ = rBaseDrop * 0.5;
    rForeX = -0.25 + Math.cos(f) * 0.2;
    lArmX = -1.55 + Math.cos(f) * 0.42;
    lArmZ = -lBaseDrop * 0.5;
    lForeX = -0.25 + Math.sin(f) * 0.2;
    lUpX = -0.45;
    lKneeX = 0.58;
    rUpX = -0.25;
    rKneeX = 0.52;
  } else if (state === 'hit') {
    rootYOffset = -0.03;
    spineRx = -0.42;
    spineRy = -0.2;
    headRx = -0.35;
    lArmX = -0.35;
    lArmZ = -lBaseDrop + 0.55;
    lForeX = -0.45;
    rArmX = -0.25;
    rArmZ = rBaseDrop - 0.55;
    rForeX = -0.45;
    lUpX = -0.15;
    rUpX = 0.28;
    rKneeX = 0.35;
  } else if (state === 'ko') {
    rootYOffset = -0.78;
    rootRx = -Math.PI * 0.48;
    hipsRy = 0;
    spineRx = 0.08;
    spineRy = 0;
    headRx = 0.15;
    headRy = 0.2;
    lArmX = -0.15;
    lArmZ = -lBaseDrop + 0.85;
    lForeX = -0.2;
    rArmX = -0.1;
    rArmZ = rBaseDrop - 0.9;
    rForeX = -0.28;
    lUpX = 0.08;
    lKneeX = 0.28;
    rUpX = -0.15;
    rKneeX = 0.4;
  } else if (state === 'victory') {
    const p = Math.sin(t * 6.5);
    rootYOffset = Math.abs(p) * 0.035;
    hipsRy = 0;
    spineRx = -0.06;
    spineRy = 0.12;
    headRx = -0.12;
    headRy = 0;
    // Raise right fist straight up in victory!
    rArmX = -2.45 + p * 0.12;
    rArmZ = rBaseDrop * 0.18;
    rForeX = -0.32;
    // Left arm on hip/guard
    lArmX = -0.5;
    lArmZ = -lBaseDrop + 0.38;
    lForeX = -1.2;
  }

  // Smoothly apply root tilt & vertical bob
  sceneRoot.rotation.x = THREE.MathUtils.lerp(sceneRoot.rotation.x, rootRx, alpha);
  const baseRootY = sceneRoot.userData.baseRootY ?? 0;
  sceneRoot.position.y = THREE.MathUtils.lerp(sceneRoot.position.y, baseRootY + rootYOffset, alpha);

  // Apply character-space bone rotations top-down
  rotateChar(map.hips, hipsRx, hipsRy, 0, alpha);
  rotateChar(map.spine, spineRx * 0.55, spineRy * 0.5, 0, alpha);
  rotateChar(map.chest, spineRx * 0.55, spineRy * 0.6, 0, alpha);
  rotateChar(map.neck, headRx * 0.4, headRy * 0.4, 0, alpha);
  rotateChar(map.head, headRx * 0.6, headRy * 0.6, 0, alpha);

  rotateChar(map.leftArm, lArmX, 0, lArmZ, alpha);
  rotateChar(map.leftForeArm, lForeX, lForeY, 0, alpha);
  rotateChar(map.rightArm, rArmX, 0, rArmZ, alpha);
  rotateChar(map.rightForeArm, rForeX, rForeY, 0, alpha);

  rotateChar(map.leftUpLeg, lUpX, 0, 0, alpha);
  rotateChar(map.leftLeg, lKneeX, 0, 0, alpha);
  rotateChar(map.rightUpLeg, rUpX, 0, 0, alpha);
  rotateChar(map.rightLeg, rKneeX, 0, 0, alpha);
}
