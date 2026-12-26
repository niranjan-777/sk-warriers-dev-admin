import React, { useCallback, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Zap } from 'lucide-react';
import * as THREE from 'three';
import { FighterAnimState, FighterConfig } from '../types';
import { Fighter3D } from '../game/Fighter3D';
import { ActiveBurst, ElectricalVfxLayer } from '../game/vfx';
import { audioEngine } from '../audio/audioEngine';

const PREVIEW_STATES: { id: FighterAnimState; label: string }[] = [
  { id: 'idle', label: 'Idle' },
  { id: 'walk', label: 'Walk' },
  { id: 'dash', label: 'Dash' },
  { id: 'block', label: 'Block' },
  { id: 'light_attack', label: 'Light' },
  { id: 'heavy_attack', label: 'Heavy' },
  { id: 'special', label: '440V Special' },
  { id: 'hit', label: 'Hit' },
  { id: 'ko', label: 'KO' },
  { id: 'victory', label: 'Victory' },
];

export const AdminPreview3D: React.FC<{ fighter: FighterConfig }> = ({ fighter }) => {
  const [pose, setPose] = useState<FighterAnimState>('idle');
  const [bursts, setBursts] = useState<ActiveBurst[]>([]);

  const handlePrune = useCallback((ids: number[]) => {
    const idSet = new Set(ids);
    setBursts((prev) => prev.filter((b) => !idSet.has(b.id)));
  }, []);

  const triggerSpecialPreview = () => {
    setPose('special');
    audioEngine.ensureUnlocked();
    audioEngine.playSpecialEffectSfx(fighter);
    setBursts((prev) => [
      ...prev.slice(-3),
      {
        id: Date.now(),
        x: 0,
        y: 1.15,
        targetX: 2.2,
        color: fighter.arcColor,
        heavy: true,
        specialEffectId: fighter.specialEffectId || 'lightning_storm',
        age: 0,
        maxAge: 1.35,
      },
    ]);
  };

  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-cyan-500/30 bg-[#070f1d] lg:sticky lg:top-20">
      <div className="flex items-center justify-between border-b border-slate-800 px-3 py-2">
        <span className="font-hud text-xs font-bold uppercase tracking-wider text-cyan-300">
          Live 3D Preview — {fighter.name}
        </span>
        <button
          type="button"
          onClick={triggerSpecialPreview}
          className="flex items-center gap-1 rounded-lg bg-gradient-to-r from-cyan-400 to-amber-400 px-2.5 py-1 text-[10px] font-bold uppercase text-slate-950 hover:brightness-110"
        >
          <Zap className="h-3 w-3" />
          Test 440V Effect
        </button>
      </div>

      <div className="relative h-72 w-full sm:h-80">
        <Canvas
          shadows
          camera={{ position: [2.6, 1.85, 3.6], fov: 38 }}
          gl={{
            antialias: true,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.15,
          }}
        >
          <color attach="background" args={['#091426']} />
          <hemisphereLight args={['#e0f2fe', '#1e293b', 0.95]} />
          <directionalLight position={[4, 7, 5]} intensity={2.1} castShadow />
          <pointLight position={[-3, 2, -2]} intensity={1.4} color={fighter.arcColor} />

          {/* Studio stage floor + grid */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <circleGeometry args={[3.4, 48]} />
            <meshStandardMaterial color="#0f1f36" roughness={0.5} metalness={0.3} />
          </mesh>
          <gridHelper args={[7, 14, '#1e40af', '#1e293b']} position={[0, 0.01, 0]} />

          <Fighter3D
            config={fighter}
            previewPose={pose}
            positionOverride={[0, 0, 0]}
            facingOverride={1}
            showSpeechBubble={false}
            disableLerp
          />

          <ElectricalVfxLayer
            bursts={bursts}
            onPrune={handlePrune}
            dangerSparkPulse={0}
            stageId="eee_power_lab"
          />

          <OrbitControls target={[0, 0.95, 0]} enablePan={false} minDistance={2} maxDistance={7} />
        </Canvas>
      </div>

      <div className="flex flex-wrap gap-1.5 border-t border-slate-800 bg-slate-950/70 p-2.5">
        {PREVIEW_STATES.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setPose(s.id)}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider transition ${
              pose === s.id
                ? 'bg-cyan-400 text-slate-950'
                : 'border border-slate-700 bg-slate-900 text-slate-300 hover:border-cyan-400'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>
    </div>
  );
};
