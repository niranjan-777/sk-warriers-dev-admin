import * as THREE from 'three';
import { WeaponId } from '../types';
import { getCopperCoilTexture, getOscilloscopeScreenTexture } from './textures';

export interface WeaponBuildResult {
  rightHandGroup: THREE.Group;
  leftHandGroup: THREE.Group;
  glowMaterials: THREE.MeshStandardMaterial[];
  animatedParts: THREE.Object3D[];
}

export function buildWeaponMeshes(weaponId: WeaponId, arcColor: string): WeaponBuildResult {
  const rightHandGroup = new THREE.Group();
  const leftHandGroup = new THREE.Group();
  const glowMaterials: THREE.MeshStandardMaterial[] = [];
  const animatedParts: THREE.Object3D[] = [];

  const arcHex = new THREE.Color(arcColor);
  const emissiveMat = new THREE.MeshStandardMaterial({
    color: arcHex,
    emissive: arcHex,
    emissiveIntensity: 2.2,
    roughness: 0.2,
    metalness: 0.1,
  });
  glowMaterials.push(emissiveMat);

  const darkSteel = new THREE.MeshStandardMaterial({
    color: '#475569',
    metalness: 0.85,
    roughness: 0.3,
  });
  const forgedRed = new THREE.MeshStandardMaterial({
    color: '#b91c1c',
    metalness: 0.45,
    roughness: 0.38,
  });
  const rubberYellow = new THREE.MeshStandardMaterial({
    color: '#eab308',
    metalness: 0.05,
    roughness: 0.72,
  });
  const rubberBlack = new THREE.MeshStandardMaterial({
    color: '#111827',
    metalness: 0.05,
    roughness: 0.82,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    map: getCopperCoilTexture(),
    metalness: 0.88,
    roughness: 0.28,
  });

  if (weaponId === 'pipe_wrench') {
    const wrench = new THREE.Group();
    // Local -Y points forward along the forearm punch direction
    wrench.rotation.set(Math.PI * 0.72, 0, 0);

    // Handle shaft
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.92, 0.06), forgedRed);
    handle.position.set(0, 0.3, 0);
    handle.castShadow = true;
    wrench.add(handle);

    // Insulated rubber grip
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.052, 0.36, 12), rubberYellow);
    grip.position.set(0, 0.02, 0);
    wrench.add(grip);

    // Collar + knurled thumbwheel
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.11), darkSteel);
    collar.position.set(0.01, 0.68, 0);
    wrench.add(collar);

    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.08, 14), rubberBlack);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(-0.07, 0.69, 0);
    wrench.add(wheel);

    // Lower jaw & hook jaw
    const lowerJaw = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.1), darkSteel);
    lowerJaw.position.set(0.09, 0.78, 0);
    lowerJaw.castShadow = true;
    wrench.add(lowerJaw);

    const upperJaw = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.11, 0.095), darkSteel);
    upperJaw.position.set(0.11, 0.94, 0);
    upperJaw.castShadow = true;
    wrench.add(upperJaw);

    const arcStrip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.65, 0.068), emissiveMat);
    arcStrip.position.set(0.03, 0.44, 0);
    wrench.add(arcStrip);

    rightHandGroup.add(wrench);
  } else if (weaponId === 'soldering_iron') {
    const iron = new THREE.Group();
    // Point glowing ceramic tip straight forward along forearm (-Y)
    iron.rotation.set(Math.PI, 0, 0);

    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.38, 14), rubberBlack);
    grip.position.set(0, 0.05, 0);
    grip.castShadow = true;
    iron.add(grip);

    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.07, 14), rubberYellow);
    band.position.set(0, 0.22, 0);
    iron.add(band);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.044, 0.56, 12), darkSteel);
    shaft.position.set(0, 0.52, 0);
    shaft.castShadow = true;
    iron.add(shaft);

    const hotMat = new THREE.MeshStandardMaterial({
      color: '#ff6a00',
      emissive: '#ff4500',
      emissiveIntensity: 3.1,
      roughness: 0.25,
    });
    glowMaterials.push(hotMat);

    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.22, 12), hotMat);
    tip.position.set(0, 0.89, 0);
    iron.add(tip);

    // Glow halo around tip
    const aura = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.012, 8, 20), emissiveMat);
    aura.rotation.x = Math.PI / 2;
    aura.position.set(0, 0.78, 0);
    iron.add(aura);
    animatedParts.push(aura);

    rightHandGroup.add(iron);
  } else if (weaponId === 'multimeter_whip') {
    // Rugged multimeter brick on left hip/hand + dynamic whip probe cable on right hand
    const meter = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.32, 0.08), rubberYellow);
    body.castShadow = true;
    meter.add(body);
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.14, 0.08),
      new THREE.MeshStandardMaterial({
        color: '#22c55e',
        emissive: '#16a34a',
        emissiveIntensity: 1.5,
      })
    );
    screen.position.set(0, 0.08, 0.042);
    meter.add(screen);
    leftHandGroup.add(meter);

    // Probe handle + arcing flexible cord segments extending forward along -Y
    const whipGroup = new THREE.Group();
    whipGroup.rotation.set(Math.PI * 0.5, 0, 0);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.3, 10), forgedRed);
    handle.rotation.x = Math.PI * 0.5;
    whipGroup.add(handle);

    const cordCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0.14),
      new THREE.Vector3(0.08, -0.06, 0.5),
      new THREE.Vector3(-0.06, 0.05, 0.92),
      new THREE.Vector3(0.03, 0.0, 1.32),
    ]);
    const cordMesh = new THREE.Mesh(new THREE.TubeGeometry(cordCurve, 18, 0.018, 8, false), emissiveMat);
    whipGroup.add(cordMesh);
    animatedParts.push(cordMesh);

    const probeTip = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.18, 10), darkSteel);
    probeTip.rotation.x = Math.PI * 0.5;
    probeTip.position.set(0.03, 0.0, 1.4);
    whipGroup.add(probeTip);
    rightHandGroup.add(whipGroup);
  } else if (weaponId === 'tesla_gauntlets') {
    const buildGauntlet = () => {
      const g = new THREE.Group();
      // Forearm axis is local Y (wrist/forearm extends upward to +Y, knuckles at -Y)
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.072, 0.24, 14), darkSteel);
      cuff.position.set(0, 0.07, 0);
      cuff.castShadow = true;
      g.add(cuff);

      const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.094, 0.094, 0.11, 16), copperMat);
      coil.position.set(0, 0.08, 0);
      g.add(coil);

      const knucklePlate = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.11), darkSteel);
      knucklePlate.position.set(0, -0.02, 0);
      knucklePlate.castShadow = true;
      g.add(knucklePlate);

      const emitter = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), emissiveMat);
      emitter.position.set(0, -0.06, 0.055);
      g.add(emitter);

      const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.012, 8, 24), emissiveMat);
      ring1.rotation.x = Math.PI / 2;
      ring1.position.set(0, 0.01, 0);
      g.add(ring1);
      animatedParts.push(ring1);

      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.01, 8, 20), emissiveMat);
      ring2.rotation.x = Math.PI / 2;
      ring2.position.set(0, 0.15, 0);
      g.add(ring2);
      animatedParts.push(ring2);
      return g;
    };

    rightHandGroup.add(buildGauntlet());
    leftHandGroup.add(buildGauntlet());
  } else if (weaponId === 'oscilloscope_shield') {
    // Portable Oscilloscope / Transformer Shield mounted to left arm, facing forward (-Y)
    const shield = new THREE.Group();
    shield.rotation.set(Math.PI * 0.5, 0, 0);
    shield.position.set(0.06, -0.04, 0.05);

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.72, 0.18), darkSteel);
    chassis.castShadow = true;
    shield.add(chassis);

    const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.78, 0.06), rubberYellow);
    bumper.position.z = 0.05;
    shield.add(bumper);

    const crtMat = new THREE.MeshStandardMaterial({
      map: getOscilloscopeScreenTexture(),
      emissiveMap: getOscilloscopeScreenTexture(),
      emissive: new THREE.Color('#22c55e'),
      emissiveIntensity: 1.5,
      roughness: 0.15,
    });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.34), crtMat);
    screen.position.set(0, 0.12, 0.095);
    shield.add(screen);

    // Rotary knobs & transformer core coil bottom
    for (let i = -1; i <= 1; i++) {
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.04, 12), rubberBlack);
      knob.rotation.x = Math.PI / 2;
      knob.position.set(i * 0.15, -0.18, 0.1);
      shield.add(knob);
    }

    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.24, 14), copperMat);
    core.rotation.z = Math.PI / 2;
    core.position.set(0, -0.1, -0.12);
    shield.add(core);

    const borderArc = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.015, 8, 24), emissiveMat);
    borderArc.position.z = 0.09;
    shield.add(borderArc);
    animatedParts.push(borderArc);

    leftHandGroup.add(shield);

    // Small baton probe on right hand
    const baton = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.036, 0.54, 10), copperMat);
    baton.rotation.x = Math.PI / 2;
    baton.position.z = 0.22;
    rightHandGroup.add(baton);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), emissiveMat);
    tip.position.z = 0.5;
    rightHandGroup.add(tip);
  }

  return { rightHandGroup, leftHandGroup, glowMaterials, animatedParts };
}
