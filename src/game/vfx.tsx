import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SpecialEffectId } from '../types';

export interface ActiveBurst {
  id: number;
  x: number;
  y: number;
  targetX?: number;
  color: string;
  heavy: boolean;
  isKO?: boolean;
  specialEffectId?: SpecialEffectId;
  age: number;
  maxAge: number;
}

interface ElectricalVfxProps {
  bursts: ActiveBurst[];
  onPrune: (ids: number[]) => void;
  dangerSparkPulse: number;
  stageId: string;
}

function buildLightningPoints(
  origin: THREE.Vector3,
  end: THREE.Vector3,
  segments = 6,
  jitter = 0.35
) {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= segments; i++) {
    const f = i / segments;
    const p = origin.clone().lerp(end, f);
    if (i > 0 && i < segments) {
      p.x += (Math.random() - 0.5) * jitter * 2;
      p.y += (Math.random() - 0.5) * jitter * 2;
      p.z += (Math.random() - 0.5) * jitter * 1.4;
    }
    pts.push(p);
  }
  return pts;
}

/**
 * Renders 12 distinct true-3D 440V special effect bursts (plus crisp hit/block/KO bursts).
 */
export const SpecialEffectBurst: React.FC<{ burst: ActiveBurst }> = ({ burst }) => {
  const groupRef = useRef<THREE.Group>(null);
  const eff = burst.specialEffectId;
  const tx = burst.targetX !== undefined ? burst.targetX - burst.x : 2.8;

  const data = useMemo(() => {
    const bolts: THREE.CatmullRomCurve3[] = [];
    const sparkCount = burst.isKO ? 28 : eff ? 22 : burst.heavy ? 16 : 9;

    if (eff === 'lightning_storm') {
      for (let i = 0; i < 6; i++) {
        const ox = (i - 2.5) * 0.9;
        bolts.push(
          new THREE.CatmullRomCurve3(
            buildLightningPoints(
              new THREE.Vector3(ox + (Math.random() - 0.5) * 0.5, 6.2, 0),
              new THREE.Vector3(ox, -burst.y, (Math.random() - 0.5) * 0.6),
              8,
              0.42
            )
          )
        );
      }
    } else if (eff === 'chain_arcs') {
      for (let i = 0; i < 5; i++) {
        bolts.push(
          new THREE.CatmullRomCurve3(
            buildLightningPoints(
              new THREE.Vector3(0, (i - 2) * 0.28, 0),
              new THREE.Vector3(tx, (Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.6),
              9,
              0.46
            )
          )
        );
      }
    } else if (eff === 'plasma_vortex' || eff === 'twin_tornado') {
      const spirals = eff === 'twin_tornado' ? 2 : 3;
      for (let s = 0; s < spirals; s++) {
        const pts: THREE.Vector3[] = [];
        const offsetX = eff === 'twin_tornado' ? (s === 0 ? -0.9 : 0.9) : 0;
        for (let i = 0; i <= 20; i++) {
          const f = i / 20;
          const ang = f * Math.PI * 5 + s * ((Math.PI * 2) / spirals);
          const r = 0.35 + f * (eff === 'twin_tornado' ? 0.6 : 1.05);
          pts.push(
            new THREE.Vector3(
              offsetX + Math.cos(ang) * r,
              -burst.y + f * 3.6,
              Math.sin(ang) * r
            )
          );
        }
        bolts.push(new THREE.CatmullRomCurve3(pts));
      }
    } else if (eff === 'laser_beam') {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 16; i++) {
        const f = i / 16;
        const ang = f * Math.PI * 8;
        pts.push(new THREE.Vector3(f * (tx + 1.8), Math.sin(ang) * 0.34, Math.cos(ang) * 0.34));
      }
      bolts.push(new THREE.CatmullRomCurve3(pts));
    } else {
      const count = burst.isKO ? 9 : burst.heavy ? 6 : 3;
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + Math.random() * 0.6;
        const len = burst.isKO ? 3.8 : burst.heavy ? 2.2 : 1.15;
        bolts.push(
          new THREE.CatmullRomCurve3(
            buildLightningPoints(
              new THREE.Vector3(0, 0, 0),
              new THREE.Vector3(
                Math.cos(ang) * len,
                Math.sin(ang) * len,
                (Math.random() - 0.5) * 0.9
              ),
              6,
              burst.heavy ? 0.34 : 0.18
            )
          )
        );
      }
    }

    const sparks = Array.from({ length: sparkCount }, () => ({
      vx: (Math.random() - 0.5) * (burst.isKO ? 11 : 7.5),
      vy: 1.5 + Math.random() * (burst.isKO ? 8 : 5.5),
      vz: (Math.random() - 0.5) * 3.8,
      s: 0.06 + Math.random() * 0.075,
    }));

    return { bolts, sparks };
  }, [burst.id, burst.heavy, burst.isKO, eff, tx]);

  const progress = Math.min(1, burst.age / burst.maxAge);
  const fade = 1 - progress;

  useFrame((_s, delta) => {
    if (!groupRef.current) return;
    if (eff === 'plasma_vortex' || eff === 'twin_tornado') {
      groupRef.current.rotation.y += delta * 6.5;
    }
  });

  const color = burst.color || '#22d3ee';

  return (
    <group ref={groupRef} position={[burst.x, burst.y, 0.25]}>
      {/* Special-specific signature 3D geometry */}
      {eff === 'fire_volt_meteor' &&
        [-1.1, 0, 1.1].map((ox, i) => {
          const drop = Math.max(-burst.y + 0.35, 5.2 - progress * 7.8 + i * 0.8);
          return (
            <group key={i} position={[ox + (1 - progress) * 1.6, drop, (i - 1) * 0.35]}>
              <mesh>
                <sphereGeometry args={[0.42 - i * 0.06, 14, 12]} />
                <meshBasicMaterial
                  color={i === 1 ? '#fde047' : '#f97316'}
                  transparent
                  opacity={fade * 0.95}
                  blending={THREE.AdditiveBlending}
                />
              </mesh>
              <mesh position={[0.4, 0.65, 0]} rotation={[0, 0, -0.45]}>
                <coneGeometry args={[0.28, 1.4, 10]} />
                <meshBasicMaterial
                  color="#ef4444"
                  transparent
                  opacity={fade * 0.65}
                  blending={THREE.AdditiveBlending}
                  depthWrite={false}
                />
              </mesh>
            </group>
          );
        })}

      {eff === 'ground_quake' && (
        <group position={[0, -burst.y + 0.08, 0]}>
          {[0.4, 0.85, 1.3].map((mult, i) => (
            <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} scale={0.4 + progress * 5.2 * mult}>
              <ringGeometry args={[0.48, 0.64, 32]} />
              <meshBasicMaterial
                color={i === 1 ? '#ffffff' : color}
                side={THREE.DoubleSide}
                transparent
                opacity={fade * 0.85}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
              />
            </mesh>
          ))}
          {[-2.2, -1.3, -0.4, 0.5, 1.4, 2.3].map((rx, i) => (
            <mesh
              key={i}
              position={[rx * (0.6 + progress * 0.6), Math.sin(progress * Math.PI) * (0.9 + (i % 3) * 0.55), (i % 2 === 0 ? 0.3 : -0.3)]}
              rotation={[progress * 4, progress * 3 + i, i]}
            >
              <dodecahedronGeometry args={[0.22, 0]} />
              <meshStandardMaterial color="#78716c" emissive={color} emissiveIntensity={fade * 1.4} roughness={0.85} />
            </mesh>
          ))}
        </group>
      )}

      {eff === 'blackout_tesla_cage' && (
        <group position={[tx * 0.6, -burst.y + 1.5, 0]}>
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const ang = (i / 6) * Math.PI * 2;
            return (
              <mesh key={i} position={[Math.cos(ang) * 1.15, 0, Math.sin(ang) * 1.15]}>
                <cylinderGeometry args={[0.045, 0.045, 3.6, 8]} />
                <meshBasicMaterial
                  color={i % 2 === 0 ? color : '#ffffff'}
                  transparent
                  opacity={fade * 0.95}
                  blending={THREE.AdditiveBlending}
                />
              </mesh>
            );
          })}
          <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 1.55, 0]}>
            <torusGeometry args={[1.18, 0.055, 8, 28]} />
            <meshBasicMaterial color={color} transparent opacity={fade} blending={THREE.AdditiveBlending} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, -1.2, 0]}>
            <torusGeometry args={[1.18, 0.055, 8, 28]} />
            <meshBasicMaterial color={color} transparent opacity={fade} blending={THREE.AdditiveBlending} />
          </mesh>
        </group>
      )}

      {eff === 'shockwave_pillars' &&
        [0.4, 1.7, 3.0].map((px, i) => {
          const active = Math.max(0, Math.min(1, (progress - i * 0.12) * 1.6));
          return (
            <mesh
              key={i}
              position={[px * (tx >= 0 ? 1 : -1), -burst.y + active * 2.1, 0]}
              scale={[1 - progress * 0.3, active * 1.4, 1 - progress * 0.3]}
            >
              <cylinderGeometry args={[0.38, 0.62, 4.4, 16, 1, true]} />
              <meshBasicMaterial
                color={i === 1 ? '#ffffff' : color}
                side={THREE.DoubleSide}
                transparent
                opacity={fade * 0.78}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
              />
            </mesh>
          );
        })}

      {eff === 'laser_beam' && (
        <mesh position={[(tx + 1.8) * 0.5, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.26 * (1 - progress * 0.45), 0.38 * (1 - progress * 0.45), Math.abs(tx) + 2.4, 16]} />
          <meshBasicMaterial
            color={color}
            transparent
            opacity={fade * 0.92}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      )}

      {eff === 'ice_volt_shatter' &&
        Array.from({ length: 12 }).map((_, i) => {
          const ang = (i / 12) * Math.PI * 2;
          const dist = progress * 3.6;
          return (
            <mesh
              key={i}
              position={[Math.cos(ang) * dist, Math.sin(ang) * dist * 0.75, Math.sin(i * 2) * dist * 0.4]}
              rotation={[i, progress * 5, ang]}
            >
              <octahedronGeometry args={[0.26, 0]} />
              <meshBasicMaterial
                color={i % 2 === 0 ? '#a5f3fc' : '#ffffff'}
                transparent
                opacity={fade * 0.9}
                blending={THREE.AdditiveBlending}
              />
            </mesh>
          );
        })}

      {eff === 'emp_dome' && (
        <group position={[0, -burst.y + 0.1, 0]}>
          <mesh scale={0.4 + progress * 4.8}>
            <sphereGeometry args={[1, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshBasicMaterial
              color={color}
              wireframe
              transparent
              opacity={fade * 0.85}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} scale={0.5 + progress * 5.2}>
            <ringGeometry args={[0.92, 1.0, 40]} />
            <meshBasicMaterial
              color="#ffffff"
              side={THREE.DoubleSide}
              transparent
              opacity={fade}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
        </group>
      )}

      {eff === 'supernova_burst' && (
        <group>
          <mesh scale={0.5 + progress * 4.2}>
            <sphereGeometry args={[0.55, 18, 16]} />
            <meshBasicMaterial
              color="#ffffff"
              transparent
              opacity={fade * 0.95}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
          {[0, Math.PI / 3, (Math.PI * 2) / 3].map((rot, i) => (
            <mesh key={i} rotation={[rot, rot * 0.7, 0]} scale={0.6 + progress * 5.5}>
              <torusGeometry args={[0.85, 0.045, 8, 32]} />
              <meshBasicMaterial
                color={i === 0 ? '#fde047' : color}
                transparent
                opacity={fade * 0.9}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
              />
            </mesh>
          ))}
        </group>
      )}

      {/* Default core flash + ground shockwave ring */}
      <mesh scale={0.4 + progress * (burst.isKO ? 2.4 : burst.heavy ? 1.3 : 0.7)}>
        <sphereGeometry args={[0.38, 14, 12]} />
        <meshBasicMaterial
          color="#ffffff"
          transparent
          opacity={fade * 0.85}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -burst.y + 0.08, 0]}
        scale={0.35 + progress * (burst.isKO ? 6.5 : burst.heavy ? 3.6 : 1.9)}
      >
        <ringGeometry args={[0.52, 0.74, 32]} />
        <meshBasicMaterial
          color={color}
          side={THREE.DoubleSide}
          transparent
          opacity={fade * 0.92}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Glowing 3D Jagged Lightning / Vortex / Beam Arcs */}
      {data.bolts.map((curve, bi) => (
        <mesh key={bi} scale={0.88 + progress * 0.35}>
          <tubeGeometry
            args={[
              curve,
              10,
              eff === 'laser_beam' ? 0.085 : burst.isKO ? 0.048 : 0.03,
              6,
              false,
            ]}
          />
          <meshBasicMaterial
            color={bi % 2 === 0 ? color : '#e0f2fe'}
            transparent
            opacity={fade}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      ))}

      {/* 3D Flying Plasma Spark Particles */}
      {data.sparks.map((sp, si) => {
        const t = burst.age;
        return (
          <mesh
            key={si}
            position={[sp.vx * t, sp.vy * t - 4.8 * t * t, sp.vz * t]}
            scale={[sp.s, sp.s * 2.2, sp.s]}
          >
            <octahedronGeometry args={[1, 0]} />
            <meshBasicMaterial
              color={si % 3 === 0 ? '#ffffff' : color}
              transparent
              opacity={fade}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
        );
      })}
    </group>
  );
};

export const ElectricalVfxLayer: React.FC<ElectricalVfxProps> = ({
  bursts,
  onPrune,
  dangerSparkPulse,
  stageId,
}) => {
  const prunedRef = useRef<number[]>([]);

  useFrame((_state, delta) => {
    const expired: number[] = [];
    for (const b of bursts) {
      b.age += delta;
      if (b.age >= b.maxAge) expired.push(b.id);
    }
    if (expired.length > 0 && expired.join(',') !== prunedRef.current.join(',')) {
      prunedRef.current = expired;
      onPrune(expired);
    }
  });

  return (
    <group>
      {bursts.map((b) => (
        <SpecialEffectBurst key={b.id} burst={b} />
      ))}

      {stageId === 'eee_power_lab' && dangerSparkPulse > 0 && (
        <SpecialEffectBurst
          burst={{
            id: 999999,
            x: (Math.random() - 0.5) * 2.6,
            y: 3.1,
            color: '#facc15',
            heavy: true,
            age: 0.08,
            maxAge: 0.45,
          }}
        />
      )}
    </group>
  );
};
