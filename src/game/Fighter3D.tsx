import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { mediaUrl } from '../api';
import { FighterAnimState, FighterConfig, FighterRuntimeState } from '../types';
import { buildStylizedFighterRig, updateRigAnimation } from './fighterRig';
import {
  buildHumanoidRigMap,
  HumanoidRigMap,
  updateHumanoidAnimation,
} from './humanoidAnimator';
import { buildWeaponMeshes } from './weapons';

interface Fighter3DProps {
  config: FighterConfig;
  runtime?: FighterRuntimeState | null;
  previewPose?: FighterAnimState;
  positionOverride?: [number, number, number];
  facingOverride?: 1 | -1;
  showSpeechBubble?: boolean;
  isSelf?: boolean;
  disableLerp?: boolean;
}

/**
 * Supports:
 * 1) Full custom rigged `.glb`/`.gltf` model with AnimationMixer blending
 * 2) Base stylized-real Male/Female rigged body with custom head `.glb` OR custom face photo texture
 * 3) Default shipped 3D PBR articulated fighters with hand-bone attached lab weapons
 */
export const Fighter3D: React.FC<Fighter3DProps> = ({
  config,
  runtime,
  previewPose,
  positionOverride,
  facingOverride,
  showSpeechBubble = true,
  isSelf = false,
  disableLerp = false,
}) => {
  const containerRef = useRef<THREE.Group>(null);
  const smoothedPos = useRef({
    x: runtime?.x ?? positionOverride?.[0] ?? 0,
    y: runtime?.y ?? positionOverride?.[1] ?? 0,
  });
  const animTimeRef = useRef(0);

  // Build stylized-real procedural articulated rig
  const rig = useMemo(
    () => buildStylizedFighterRig(config),
    [
      config.id,
      config.gender,
      config.weaponId,
      config.arcColor,
      config.outfit.primaryColor,
      config.outfit.secondaryColor,
      config.outfit.accentColor,
      config.outfit.skinColor,
      config.outfit.hairColor,
      config.outfit.pantColor,
      config.outfit.shoeColor,
    ]
  );

  // Custom full GLB/FBX model override (when uploaded via /dev-admin)
  const [customGltf, setCustomGltf] = useState<{
    scene: THREE.Group;
    mixer: THREE.AnimationMixer;
    actions: Record<string, THREE.AnimationAction>;
    rigMap: HumanoidRigMap | null;
    auraRing: THREE.Mesh;
    auraRing2: THREE.Mesh;
  } | null>(null);
  const activeActionRef = useRef<THREE.AnimationAction | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!config.customModelUrl) {
      setCustomGltf(null);
      return;
    }
    const url = mediaUrl(config.customModelUrl) || config.customModelUrl;
    const isFbx = url.toLowerCase().split('?')[0].endsWith('.fbx');

    const normalizeAndMount = (scene: THREE.Group, animations: THREE.AnimationClip[]) => {
      if (cancelled) return;
      const box = new THREE.Box3().setFromObject(scene);
      const size = new THREE.Vector3();
      box.getSize(size);
      if (size.y > 0.01) {
        const s = 1.85 / size.y;
        scene.scale.setScalar(s);
        box.setFromObject(scene);
      }
      scene.position.y -= box.min.y;
      scene.userData.baseRootY = scene.position.y;
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
        }
      });

      // Auto-map humanoid bones so static .fbx/.glb avatars get full skeletal fighting animations!
      const rigMap = buildHumanoidRigMap(scene);

      // Attach assigned 3D electrical lab weapon to hand bones when present
      if (rigMap && (rigMap.rightHand || rigMap.leftHand)) {
        const w = buildWeaponMeshes(config.weaponId, config.arcColor);
        const invScale = 1 / Math.max(0.001, scene.scale.x);
        w.rightHandGroup.scale.setScalar(invScale);
        w.leftHandGroup.scale.setScalar(invScale);
        if (rigMap.rightHand) rigMap.rightHand.bone.add(w.rightHandGroup);
        if (rigMap.leftHand) rigMap.leftHand.bone.add(w.leftHandGroup);
      }

      // Add glowing 440V surge aura rings around custom avatar
      const auraMat = new THREE.MeshStandardMaterial({
        color: config.arcColor,
        emissive: new THREE.Color(config.arcColor),
        emissiveIntensity: 3.0,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const auraRing = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.018, 10, 36), auraMat);
      auraRing.rotation.x = Math.PI / 2;
      auraRing.position.y = 0.08;
      const auraRing2 = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.014, 8, 32), auraMat);
      auraRing2.position.y = 1.05;

      const mixer = new THREE.AnimationMixer(scene);
      const actions: Record<string, THREE.AnimationAction> = {};
      for (const clip of animations) {
        actions[clip.name.toLowerCase()] = mixer.clipAction(clip);
      }
      setCustomGltf({ scene, mixer, actions, rigMap, auraRing, auraRing2 });
    };

    if (isFbx) {
      const fbxLoader = new FBXLoader();
      fbxLoader.load(
        url,
        (fbx) => normalizeAndMount(fbx, fbx.animations || []),
        undefined,
        () => {
          if (!cancelled) setCustomGltf(null);
        }
      );
    } else {
      const loader = new GLTFLoader();
      loader.load(
        url,
        (gltf) => normalizeAndMount(gltf.scene, gltf.animations || []),
        undefined,
        () => {
          if (!cancelled) setCustomGltf(null);
        }
      );
    }
    return () => {
      cancelled = true;
    };
  }, [config.customModelUrl]);

  // Custom face texture photo swap onto base Male/Female head
  useEffect(() => {
    if (!config.customFaceTextureUrl) return;
    let cancelled = false;
    const loader = new THREE.TextureLoader();
    loader.load(mediaUrl(config.customFaceTextureUrl) || config.customFaceTextureUrl, (tex) => {
      if (cancelled) return;
      tex.colorSpace = THREE.SRGBColorSpace;
      rig.faceMaterial.map = tex;
      rig.faceMaterial.needsUpdate = true;
    });
    return () => {
      cancelled = true;
    };
  }, [config.customFaceTextureUrl, rig]);

  // Custom 3D head .glb mounted to neck/head bone
  useEffect(() => {
    if (!config.customHeadModelUrl) return;
    let cancelled = false;
    let addedHead: THREE.Group | null = null;
    const loader = new GLTFLoader();
    loader.load(mediaUrl(config.customHeadModelUrl) || config.customHeadModelUrl, (gltf) => {
      if (cancelled) return;
      const headScene = gltf.scene;
      const box = new THREE.Box3().setFromObject(headScene);
      const size = new THREE.Vector3();
      box.getSize(size);
      if (size.y > 0.01) {
        headScene.scale.setScalar(0.32 / size.y);
      }
      rig.headMesh.visible = false;
      rig.head.add(headScene);
      addedHead = headScene;
    });
    return () => {
      cancelled = true;
      if (addedHead) rig.head.remove(addedHead);
      rig.headMesh.visible = true;
    };
  }, [config.customHeadModelUrl, rig]);

  useFrame((_state, delta) => {
    const dt = Math.min(0.05, delta);
    animTimeRef.current += dt;

    const targetX = runtime?.x ?? positionOverride?.[0] ?? 0;
    const targetY = runtime?.y ?? positionOverride?.[1] ?? 0;
    const facing = runtime?.facing ?? facingOverride ?? 1;
    const state: FighterAnimState = previewPose ?? runtime?.state ?? 'idle';
    const auraActive = Boolean(runtime?.auraActive || previewPose === 'special');
    const hitFlash = runtime?.hitFlash ?? 0;

    if (disableLerp) {
      smoothedPos.current.x = targetX;
      smoothedPos.current.y = targetY;
    } else {
      smoothedPos.current.x = THREE.MathUtils.lerp(
        smoothedPos.current.x,
        targetX,
        1 - Math.exp(-22 * dt)
      );
      smoothedPos.current.y = THREE.MathUtils.lerp(
        smoothedPos.current.y,
        targetY,
        1 - Math.exp(-24 * dt)
      );
    }

    if (containerRef.current) {
      containerRef.current.position.set(smoothedPos.current.x, smoothedPos.current.y, 0);
      const targetYaw = facing === 1 ? Math.PI * 0.5 : -Math.PI * 0.5;
      containerRef.current.rotation.y = THREE.MathUtils.lerp(
        containerRef.current.rotation.y,
        targetYaw,
        1 - Math.exp(-18 * dt)
      );
    }

    if (customGltf) {
      customGltf.mixer.update(dt);
      const keyList = Object.keys(customGltf.actions);
      const desired =
        keyList.find((k) => k.includes(state.replace('_', ' '))) ||
        keyList.find((k) =>
          state === 'light_attack' || state === 'heavy_attack' || state === 'special'
            ? k.includes('attack') || k.includes('punch') || k.includes('slash')
            : state === 'ko'
              ? k.includes('death') || k.includes('die') || k.includes('ko')
              : k.includes(state)
        ) ||
        keyList.find((k) => k.includes('idle')) ||
        keyList[0];

      const nextAction = desired ? customGltf.actions[desired] : null;
      if (nextAction) {
        if (nextAction !== activeActionRef.current) {
          if (activeActionRef.current) activeActionRef.current.fadeOut(0.15);
          nextAction.reset().fadeIn(0.15).play();
          activeActionRef.current = nextAction;
        }
        customGltf.scene.rotation.x = 0;
        customGltf.scene.rotation.z = 0;
      } else if (customGltf.rigMap) {
        // Real skeletal bone animation for static Mixamo/Avaturn/FBX/GLB avatars!
        updateHumanoidAnimation(
          customGltf.rigMap,
          customGltf.scene,
          state,
          animTimeRef.current,
          dt
        );
      } else {
        // Whole-mesh fallback only if model has no recognizable humanoid skeleton
        const t = animTimeRef.current;
        const scene = customGltf.scene;
        let rx = 0;
        let rz = 0;
        let bob = 0;
        if (state === 'idle') bob = Math.sin(t * 3.5) * 0.025;
        else if (state === 'walk') {
          bob = Math.abs(Math.sin(t * 10)) * 0.06;
          rx = 0.1;
        } else if (state === 'dash') rx = 0.38;
        else if (state === 'light_attack') rx = 0.32;
        else if (state === 'heavy_attack') rx = 0.45;
        else if (state === 'special') {
          rz = Math.sin(t * 24) * 0.18;
          bob = 0.12 + Math.sin(t * 16) * 0.06;
        } else if (state === 'hit') rx = -0.35;
        else if (state === 'ko') rx = -Math.PI * 0.46;
        else if (state === 'victory') bob = Math.abs(Math.sin(t * 6)) * 0.12;
        scene.rotation.x = THREE.MathUtils.lerp(scene.rotation.x, rx, 1 - Math.exp(-14 * dt));
        scene.rotation.z = THREE.MathUtils.lerp(scene.rotation.z, rz, 1 - Math.exp(-14 * dt));
        if (containerRef.current) {
          containerRef.current.position.y = smoothedPos.current.y + bob;
        }
      }

      // Update glowing 440V surge aura rings on custom avatar
      const auraMat = customGltf.auraRing.material as THREE.MeshStandardMaterial;
      const targetAuraOp = state === 'special' ? 0.92 : auraActive ? 0.62 : 0;
      auraMat.opacity = THREE.MathUtils.lerp(auraMat.opacity, targetAuraOp, 1 - Math.exp(-9 * dt));
      customGltf.auraRing.rotation.z += dt * 4.5;
      customGltf.auraRing2.rotation.y += dt * 5.2;
      customGltf.auraRing2.rotation.x = Math.sin(animTimeRef.current * 5) * 0.6;
    } else {
      updateRigAnimation(rig, state, animTimeRef.current, dt, auraActive, hitFlash);
    }
  });

  return (
    <group ref={containerRef}>
      {customGltf ? (
        <>
          <primitive object={customGltf.scene} />
          <primitive object={customGltf.auraRing} />
          <primitive object={customGltf.auraRing2} />
        </>
      ) : (
        <primitive object={rig.root} />
      )}

      {/* Subtle grounding contact shadow disc under fighter */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -smoothedPos.current.y + 0.02, 0]}
      >
        <circleGeometry args={[0.58, 24]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.38} depthWrite={false} />
      </mesh>

      {/* Subtle self-indicator electric ring beneath feet */}
      {isSelf && (
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, -smoothedPos.current.y + 0.03, 0]}
        >
          <ringGeometry args={[0.62, 0.72, 28]} />
          <meshBasicMaterial color={config.arcColor} transparent opacity={0.55} depthWrite={false} />
        </mesh>
      )}

      {/* Floating 3D-tracked Rayalaseema emote/slang speech bubble */}
      {showSpeechBubble && runtime?.emoteText && (
        <Html position={[0, 2.38, 0]} center distanceFactor={9.5}>
          <div
            className="animate-speech-bob pointer-events-none whitespace-nowrap rounded-xl border-2 px-3 py-1.5 font-hud text-xs font-bold uppercase tracking-wide text-slate-950 shadow-2xl"
            style={{
              background: '#fefce8',
              borderColor: config.arcColor,
              boxShadow: `0 0 20px ${config.arcColor}88`,
            }}
          >
            {runtime.emoteText}
          </div>
        </Html>
      )}
    </group>
  );
};
