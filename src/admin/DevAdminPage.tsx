import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Lock,
  Mic,
  Palette,
  Play,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  Users,
  Zap,
} from 'lucide-react';
import { apiUrl, BACKEND_URL } from '../api';
import { audioEngine, DEFAULT_AUDIO_FX } from '../audio/audioEngine';
import {
  AudioFxSettings,
  FighterConfig,
  GameConfig,
  SpecialEffectId,
  SpecialEffectMeta,
  VoiceTrigger,
  WeaponId,
} from '../types';
import { AdminPreview3D } from './AdminPreview3D';
import { BrandingTab } from './BrandingTab';

const FX_PRESETS: { label: string; fx: AudioFxSettings }[] = [
  { label: 'Natural', fx: { bassBoostDb: 2, pitchRate: 1.0, echoAmount: 0, reverbAmount: 0.05, distortion: 0, volume: 1.0 } },
  { label: 'Deep Bass', fx: { bassBoostDb: 15, pitchRate: 0.92, echoAmount: 0.14, reverbAmount: 0.12, distortion: 0.06, volume: 1.1 } },
  { label: 'Stadium Echo', fx: { bassBoostDb: 11, pitchRate: 0.98, echoAmount: 0.48, reverbAmount: 0.55, distortion: 0.05, volume: 1.1 } },
  { label: 'Heavy Arcade', fx: { bassBoostDb: 16, pitchRate: 0.88, echoAmount: 0.22, reverbAmount: 0.18, distortion: 0.34, volume: 1.15 } },
  { label: 'Volt Robot', fx: { bassBoostDb: 10, pitchRate: 0.8, echoAmount: 0.35, reverbAmount: 0.32, distortion: 0.55, volume: 1.05 } },
];

const ARC_PRESETS = ['#22d3ee', '#facc15', '#a855f7', '#38bdf8', '#f43f5e', '#4ade80'];
const VOICE_TRIGGERS: { id: VoiceTrigger; label: string }[] = [
  { id: 'select', label: 'Character Select' },
  { id: 'intro', label: 'Round Intro' },
  { id: 'attack', label: 'Attack Grunt' },
  { id: 'special', label: 'Electrical Special Move' },
  { id: 'ko', label: 'KO / Victory' },
];

export const DevAdminPage: React.FC = () => {
  const [token, setToken] = useState<string | null>(() => sessionStorage.getItem('volt_admin_token'));
  const [pin, setPin] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [tab, setTab] = useState<'branding' | 'fighters' | 'voices'>('fighters');

  const [config, setConfig] = useState<GameConfig | null>(null);
  const [fighters, setFighters] = useState<FighterConfig[]>([]);
  const [specialEffects, setSpecialEffects] = useState<SpecialEffectMeta[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [draftFighter, setDraftFighter] = useState<FighterConfig | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  };

  useEffect(() => {
    fetch(apiUrl('/api/bootstrap'))
      .then((r) => r.json())
      .then(
        (d: {
          config: GameConfig;
          fighters: FighterConfig[];
          specialEffects?: SpecialEffectMeta[];
        }) => {
          setConfig(d.config);
          setFighters(d.fighters);
          if (d.specialEffects) setSpecialEffects(d.specialEffects);
          if (d.fighters[0]) {
            setSelectedId(d.fighters[0].id);
            setDraftFighter(structuredClone(d.fighters[0]));
          }
        }
      )
      .catch(() => showToast('Failed to reach backend server API.'));
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    try {
      const resp = await fetch(apiUrl('/api/admin/auth'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin }),
      });
      const data = (await resp.json()) as { ok?: boolean; token?: string; error?: string };
      if (!resp.ok || !data.token) {
        setAuthError(data.error || 'Invalid Developer PIN.');
        return;
      }
      sessionStorage.setItem('volt_admin_token', data.token);
      setToken(data.token);
      setPin('');
    } catch {
      setAuthError('Could not connect to server.');
    }
  };

  const authHeaders = () => ({
    'Content-Type': 'application/json',
    'x-admin-token': token || '',
  });

  const handleUnauthorized = () => {
    sessionStorage.removeItem('volt_admin_token');
    setToken(null);
    setAuthError('Session expired (server restarted). Please enter PIN again.');
  };

  const uploadFile = async (file: File): Promise<string | null> => {
    const fd = new FormData();
    fd.append('file', file);
    const resp = await fetch(apiUrl('/api/admin/upload'), {
      method: 'POST',
      headers: { 'x-admin-token': token || '' },
      body: fd,
    });
    if (resp.status === 401) {
      handleUnauthorized();
      return null;
    }
    const data = (await resp.json()) as { ok?: boolean; url?: string; error?: string };
    if (!resp.ok || !data.url) {
      showToast(data.error || 'Upload failed.');
      return null;
    }
    return data.url;
  };

  const saveConfig = async () => {
    if (!config) return;
    setSaving(true);
    try {
      const resp = await fetch(apiUrl('/api/admin/config'), {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify(config),
      });
      if (resp.status === 401) {
        handleUnauthorized();
        return;
      }
      if (!resp.ok) throw new Error('Save failed (check PIN session).');
      const data = (await resp.json()) as { config: GameConfig };
      setConfig(data.config);
      showToast('Published live! All connected players updated.');
    } catch (err) {
      showToast((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const saveFighter = async () => {
    if (!draftFighter) return;
    setSaving(true);
    try {
      const resp = await fetch(apiUrl('/api/admin/fighters'), {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(draftFighter),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        fighters: FighterConfig[];
        fighter: FighterConfig;
        error?: string;
      };
      if (resp.status === 401) {
        handleUnauthorized();
        return;
      }
      if (!resp.ok || !data.fighters) throw new Error(data.error || 'Failed to save fighter.');
      setFighters(data.fighters);
      setSelectedId(data.fighter.id);
      setDraftFighter(structuredClone(data.fighter));
      showToast(`Saved ${data.fighter.name} live!`);
    } catch (err) {
      showToast((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const deleteFighter = async (id: string) => {
    if (!confirm('Delete this fighter permanently?')) return;
    try {
      const resp = await fetch(apiUrl(`/api/admin/fighters/${encodeURIComponent(id)}`), {
        method: 'DELETE',
        headers: authHeaders(),
      });
      const data = (await resp.json()) as { fighters?: FighterConfig[]; error?: string };
      if (!resp.ok || !data.fighters) {
        showToast(data.error || 'Delete failed.');
        return;
      }
      setFighters(data.fighters);
      if (data.fighters[0]) {
        setSelectedId(data.fighters[0].id);
        setDraftFighter(structuredClone(data.fighters[0]));
      }
      showToast('Fighter deleted.');
    } catch {
      showToast('Delete error.');
    }
  };

  const createNewFighter = () => {
    const newF: FighterConfig = {
      id: `custom_${Date.now().toString(36)}`,
      name: 'New Volt Fighter',
      shortName: 'NEW',
      dept: 'EEE II YEAR',
      gender: 'male',
      weaponId: 'tesla_gauntlets',
      arcColor: '#22d3ee',
      stats: { speed: 82, power: 84, voltage: 88 },
      outfit: {
        primaryColor: '#1e293b',
        secondaryColor: '#f59e0b',
        accentColor: '#22d3ee',
        skinColor: '#c68c64',
        hairColor: '#161311',
        pantColor: '#0f172a',
        shoeColor: '#e2e8f0',
      },
      customModelUrl: null,
      customHeadModelUrl: null,
      customFaceTextureUrl: null,
      voicePitch: 0.88,
      tagline: 'Custom 3D Arena Contender',
      voices: {
        select: { text: 'Mass entry ready ra!' },
        intro: { text: 'Current shock istha choosko!' },
        attack: { text: 'Bang!' },
        special: { text: '440V Surge! Lab Viva Panic!' },
        ko: { text: 'Fuse out!' },
      },
    };
    setSelectedId(newF.id);
    setDraftFighter(newF);
  };

  const resetAll = async () => {
    if (!confirm('Reset all branding, slang, and fighters back to SKUCET defaults?')) return;
    const resp = await fetch(apiUrl('/api/admin/reset'), { method: 'POST', headers: authHeaders() });
    const data = (await resp.json()) as { config: GameConfig; fighters: FighterConfig[] };
    if (resp.ok) {
      setConfig(data.config);
      setFighters(data.fighters);
      if (data.fighters[0]) {
        setSelectedId(data.fighters[0].id);
        setDraftFighter(structuredClone(data.fighters[0]));
      }
      showToast('Restored SKUCET defaults.');
    }
  };

  if (!token) {
    return (
      <div className="cms-scroll-area flex min-h-screen items-center justify-center bg-[#050b14] p-4">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-sm rounded-2xl border border-cyan-500/35 bg-slate-950/90 p-6 shadow-2xl"
        >
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300">
              <Lock className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold uppercase text-white">
                Developer CMS
              </h1>
              <p className="text-xs text-slate-400">Hidden Route • PIN Protected</p>
            </div>
          </div>

          <input
            type="password"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="Enter Developer PIN"
            className="w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-center font-hud text-xl tracking-[0.35em] text-amber-300 outline-none placeholder:text-sm placeholder:tracking-normal placeholder:text-slate-500 focus:border-cyan-400"
            autoFocus
          />

          {authError && <div className="mt-2 text-center text-xs text-red-400">{authError}</div>}

          <button
            type="submit"
            className="mt-4 w-full rounded-xl bg-gradient-to-r from-cyan-400 to-amber-400 py-3 font-display text-lg font-bold uppercase text-slate-950 hover:brightness-110"
          >
            Unlock CMS
          </button>

          <a
            href={BACKEND_URL || 'http://localhost:3001'}
            className="mt-4 flex items-center justify-center gap-1 text-xs text-slate-400 hover:text-cyan-300"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Game Arena
          </a>
        </form>
      </div>
    );
  }

  return (
    <div className="cms-scroll-area h-screen w-screen overflow-y-auto bg-[#050b14] text-slate-100">
      {/* Header */}
      <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-950/92 px-4 py-3 backdrop-blur-md sm:px-6">
        <div className="flex items-center gap-3">
          <Zap className="h-6 w-6 fill-amber-300 text-amber-300" />
          <div>
            <h1 className="font-display text-xl font-bold uppercase tracking-wider text-white">
              {config?.gameTitle || 'Volt Clash 3D'} — Developer CMS
            </h1>
            <div className="text-[11px] text-cyan-300">
              Live Hot-Reload via Socket.io • 3D GLB & Bass-Boosted Voice Pipeline
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={resetAll}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:border-amber-400 hover:text-amber-300"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Defaults
          </button>
          <a
            href={BACKEND_URL || 'http://localhost:3001'}
            className="flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-bold text-cyan-200 hover:bg-cyan-500/30"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Open Arena
          </a>
        </div>
      </header>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-800 bg-slate-950/60 px-4 py-2.5 sm:px-6">
        {[
          { id: 'fighters', label: 'Fighters & 3D Avatars', icon: Users },
          { id: 'voices', label: 'Voice Line Manager', icon: Mic },
          { id: 'branding', label: 'Global Branding & Slang', icon: Palette },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as 'branding' | 'fighters' | 'voices')}
              className={`flex items-center gap-1.5 rounded-lg px-4 py-2 font-hud text-xs font-bold uppercase tracking-wider transition ${
                active
                  ? 'bg-cyan-500 text-slate-950'
                  : 'border border-slate-800 bg-slate-900 text-slate-300 hover:border-cyan-400/50'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl p-4 sm:p-6">
        {tab === 'branding' && config && (
          <BrandingTab
            config={config}
            onChange={setConfig}
            onSave={saveConfig}
            saving={saving}
          />
        )}

        {(tab === 'fighters' || tab === 'voices') && config && draftFighter && (
          <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
            {/* Left Roster List */}
            <aside className="space-y-2">
              <button
                type="button"
                onClick={createNewFighter}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-cyan-400/60 bg-cyan-500/10 py-2.5 font-hud text-xs font-bold uppercase text-cyan-200 hover:bg-cyan-500/20"
              >
                <Plus className="h-4 w-4" />
                Add Fighter
              </button>

              {fighters.map((f) => (
                <div
                  key={f.id}
                  onClick={() => {
                    setSelectedId(f.id);
                    setDraftFighter(structuredClone(f));
                  }}
                  className={`flex cursor-pointer items-center justify-between rounded-xl border p-3 transition ${
                    selectedId === f.id
                      ? 'border-cyan-400 bg-cyan-500/15'
                      : 'border-slate-800 bg-slate-900/70 hover:border-slate-600'
                  }`}
                >
                  <div>
                    <div className="font-display text-base font-bold uppercase text-white">
                      {f.name}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {f.dept} • {f.gender}
                    </div>
                  </div>
                  <span
                    className="h-4 w-4 rounded-full border border-white/50"
                    style={{ backgroundColor: f.arcColor }}
                  />
                </div>
              ))}
            </aside>

            {/* Right Editor Pane */}
            <section className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-2xl font-bold uppercase text-white">
                    {draftFighter.name}
                  </h2>
                  <p className="text-xs text-slate-400">ID: {draftFighter.id}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => deleteFighter(draftFighter.id)}
                    className="flex items-center gap-1 rounded-xl border border-red-500/40 bg-red-500/15 px-3 py-2 text-xs font-bold text-red-200 hover:bg-red-500/30"
                  >
                    <Trash2 className="h-4 w-4" />
                    Delete
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={saveFighter}
                    className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-amber-400 px-5 py-2 font-hud text-sm font-bold uppercase text-slate-950 hover:brightness-110"
                  >
                    <Save className="h-4 w-4" />
                    {saving ? 'Saving...' : 'Save Fighter Live'}
                  </button>
                </div>
              </div>

              {tab === 'fighters' ? (
                <div className="grid gap-5 lg:grid-cols-[1.08fr_0.92fr] lg:items-start">
                  <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="space-y-1">
                        <span className="text-xs text-slate-400">Full Name</span>
                        <input
                          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                          value={draftFighter.name}
                          onChange={(e) =>
                            setDraftFighter({ ...draftFighter, name: e.target.value })
                          }
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-xs text-slate-400">Short HUD Name</span>
                        <input
                          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                          value={draftFighter.shortName}
                          onChange={(e) =>
                            setDraftFighter({
                              ...draftFighter,
                              shortName: e.target.value.toUpperCase(),
                            })
                          }
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-xs text-slate-400">Department Tag</span>
                        <input
                          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                          value={draftFighter.dept}
                          onChange={(e) =>
                            setDraftFighter({ ...draftFighter, dept: e.target.value })
                          }
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-xs text-slate-400">Gender Base Rig</span>
                        <select
                          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                          value={draftFighter.gender}
                          onChange={(e) =>
                            setDraftFighter({
                              ...draftFighter,
                              gender: e.target.value === 'female' ? 'female' : 'male',
                            })
                          }
                        >
                          <option value="male">Male Stylized-Real Rig</option>
                          <option value="female">Female Stylized-Real Rig</option>
                        </select>
                      </label>
                      <label className="space-y-1 sm:col-span-2">
                        <span className="text-xs text-slate-400">Assigned 3D Lab Weapon</span>
                        <select
                          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                          value={draftFighter.weaponId}
                          onChange={(e) =>
                            setDraftFighter({
                              ...draftFighter,
                              weaponId: e.target.value as WeaponId,
                            })
                          }
                        >
                          {config.weapons.map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.name}
                            </option>
                          ))}
                        </select>
                      </label>

                      {/* Unique 440V Special Effect Selector (12 Styles) */}
                      <label className="space-y-1 sm:col-span-2">
                        <span className="text-xs font-bold uppercase text-amber-300">
                          Signature 440V Special Effect ({specialEffects.length || 12} Styles)
                        </span>
                        <select
                          className="w-full rounded-lg border border-amber-400/50 bg-slate-950 px-3 py-2 text-sm font-semibold text-amber-200"
                          value={draftFighter.specialEffectId || 'lightning_storm'}
                          onChange={(e) => {
                            const effId = e.target.value as SpecialEffectId;
                            const meta = specialEffects.find((s) => s.id === effId);
                            setDraftFighter({
                              ...draftFighter,
                              specialEffectId: effId,
                              arcColor: meta?.defaultColor || draftFighter.arcColor,
                            });
                          }}
                        >
                          {specialEffects.map((eff) => (
                            <option key={eff.id} value={eff.id}>
                              {eff.name} — {eff.description}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    {/* Stats Sliders */}
                    <div className="space-y-2 border-t border-slate-800 pt-3">
                      <span className="text-xs font-bold uppercase text-amber-300">Combat Stats</span>
                      {(['speed', 'power', 'voltage'] as const).map((stat) => (
                        <div key={stat} className="flex items-center gap-3">
                          <span className="w-16 text-xs uppercase text-slate-300">{stat}</span>
                          <input
                            type="range"
                            min={40}
                            max={100}
                            value={draftFighter.stats[stat]}
                            onChange={(e) =>
                              setDraftFighter({
                                ...draftFighter,
                                stats: { ...draftFighter.stats, [stat]: Number(e.target.value) },
                              })
                            }
                            className="flex-1 accent-cyan-400"
                          />
                          <span className="w-8 text-right text-xs font-bold text-cyan-300">
                            {draftFighter.stats[stat]}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Arc Color + Outfit Colors */}
                    <div className="space-y-3 border-t border-slate-800 pt-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold uppercase text-amber-300">
                          Electrical Arc Color
                        </span>
                        {ARC_PRESETS.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() =>
                              setDraftFighter({
                                ...draftFighter,
                                arcColor: hex,
                                outfit: { ...draftFighter.outfit, accentColor: hex },
                              })
                            }
                            className={`h-6 w-6 rounded-full border-2 ${
                              draftFighter.arcColor === hex ? 'border-white scale-110' : 'border-transparent'
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                        <input
                          type="color"
                          value={draftFighter.arcColor}
                          onChange={(e) =>
                            setDraftFighter({ ...draftFighter, arcColor: e.target.value })
                          }
                          className="h-6 w-10 cursor-pointer bg-transparent"
                        />
                      </div>

                      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                        {(
                          [
                            ['primaryColor', 'Jacket'],
                            ['secondaryColor', 'Trim'],
                            ['skinColor', 'Skin'],
                            ['hairColor', 'Hair'],
                            ['pantColor', 'Pants'],
                            ['shoeColor', 'Shoes'],
                          ] as const
                        ).map(([k, lbl]) => (
                          <label key={k} className="flex flex-col items-center gap-1">
                            <span className="text-[10px] text-slate-400">{lbl}</span>
                            <input
                              type="color"
                              value={draftFighter.outfit[k]}
                              onChange={(e) =>
                                setDraftFighter({
                                  ...draftFighter,
                                  outfit: { ...draftFighter.outfit, [k]: e.target.value },
                                })
                              }
                              className="h-8 w-full cursor-pointer rounded bg-transparent"
                            />
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* 3D GLB Avatar / Head / Face Texture Uploaders */}
                    <div className="space-y-2 border-t border-slate-800 pt-3">
                      <span className="text-xs font-bold uppercase text-cyan-300">
                        3D Avatar Uploads (Real Photo → GLB / Face Texture)
                      </span>
                      <div className="grid gap-2 sm:grid-cols-3">
                        <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-600 bg-slate-950/70 p-2.5 text-center text-[11px] hover:border-cyan-400">
                          <Upload className="mb-1 h-4 w-4 text-cyan-300" />
                          <span>Full Rig .GLB / .FBX</span>
                          <input
                            type="file"
                            accept=".glb,.gltf,.fbx"
                            className="hidden"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              const url = await uploadFile(file);
                              if (url) {
                                setDraftFighter({ ...draftFighter, customModelUrl: url });
                                showToast('Uploaded full 3D model!');
                              }
                            }}
                          />
                        </label>
                        <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-600 bg-slate-950/70 p-2.5 text-center text-[11px] hover:border-cyan-400">
                          <Upload className="mb-1 h-4 w-4 text-amber-300" />
                          <span>3D Head .GLB</span>
                          <input
                            type="file"
                            accept=".glb,.gltf"
                            className="hidden"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              const url = await uploadFile(file);
                              if (url) {
                                setDraftFighter({ ...draftFighter, customHeadModelUrl: url });
                                showToast('Uploaded custom 3D head .glb!');
                              }
                            }}
                          />
                        </label>
                        <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-600 bg-slate-950/70 p-2.5 text-center text-[11px] hover:border-cyan-400">
                          <Upload className="mb-1 h-4 w-4 text-emerald-300" />
                          <span>Face Photo Texture</span>
                          <input
                            type="file"
                            accept=".png,.jpg,.jpeg,.webp"
                            className="hidden"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              const url = await uploadFile(file);
                              if (url) {
                                setDraftFighter({ ...draftFighter, customFaceTextureUrl: url });
                                showToast('Mapped custom face texture onto rig!');
                              }
                            }}
                          />
                        </label>
                      </div>
                      {(draftFighter.customModelUrl ||
                        draftFighter.customHeadModelUrl ||
                        draftFighter.customFaceTextureUrl) && (
                        <button
                          type="button"
                          onClick={() =>
                            setDraftFighter({
                              ...draftFighter,
                              customModelUrl: null,
                              customHeadModelUrl: null,
                              customFaceTextureUrl: null,
                            })
                          }
                          className="text-[11px] text-rose-300 hover:underline"
                        >
                          Clear custom 3D/texture uploads (revert to base stylized-real rig)
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Interactive 3D Preview Viewport inside CMS */}
                  <AdminPreview3D fighter={draftFighter} />
                </div>
              ) : (
                /* Voice Line Manager Tab */
                <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
                  {/* Per-Fighter Bass & Audio FX Controls for Uploaded MP3 Recordings */}
                  {(() => {
                    const fx: AudioFxSettings = {
                      ...DEFAULT_AUDIO_FX,
                      ...(draftFighter.audioFx || {}),
                    };
                    const setFx = (patch: Partial<AudioFxSettings>) =>
                      setDraftFighter({
                        ...draftFighter,
                        audioFx: { ...fx, ...patch },
                      });
                    return (
                      <div className="space-y-3 rounded-xl border border-cyan-500/35 bg-slate-950/80 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h3 className="font-hud text-sm font-bold uppercase tracking-wider text-cyan-300">
                              Custom MP3 Bass & Voice FX Pipeline ({draftFighter.shortName})
                            </h3>
                            <p className="text-[11px] text-slate-400">
                              Applies live to all uploaded voice MP3s & special effect SFX for this fighter.
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {FX_PRESETS.map((p) => (
                              <button
                                key={p.label}
                                type="button"
                                onClick={() => setFx(p.fx)}
                                className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[10px] font-bold uppercase text-amber-200 hover:border-amber-300"
                              >
                                {p.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                          {(
                            [
                              ['bassBoostDb', 'Bass Boost (120Hz)', -6, 20, 1, `${fx.bassBoostDb} dB`],
                              ['pitchRate', 'Pitch / Speed', 0.65, 1.45, 0.02, `${fx.pitchRate.toFixed(2)}x`],
                              ['echoAmount', 'Echo Delay', 0, 0.85, 0.05, `${Math.round(fx.echoAmount * 100)}%`],
                              ['reverbAmount', 'Stadium Reverb', 0, 0.85, 0.05, `${Math.round(fx.reverbAmount * 100)}%`],
                              ['distortion', 'Arcade Grit', 0, 1.0, 0.05, `${Math.round(fx.distortion * 100)}%`],
                              ['volume', 'Clip Volume', 0.2, 1.5, 0.05, `${Math.round(fx.volume * 100)}%`],
                            ] as const
                          ).map(([key, label, min, max, step, valText]) => (
                            <label key={key} className="space-y-1">
                              <div className="flex justify-between text-[11px]">
                                <span className="text-slate-300">{label}</span>
                                <span className="font-bold text-cyan-300">{valText}</span>
                              </div>
                              <input
                                type="range"
                                min={min}
                                max={max}
                                step={step}
                                value={fx[key]}
                                onChange={(e) => setFx({ [key]: Number(e.target.value) })}
                                className="w-full accent-cyan-400"
                              />
                            </label>
                          ))}
                        </div>

                        {/* Dedicated 440V Special Effect SFX MP3 Upload */}
                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
                          <div className="text-xs">
                            <span className="font-bold uppercase text-amber-300">
                              440V Special Effect Sound (MP3/WAV):{' '}
                            </span>
                            <span className="text-slate-400">
                              {draftFighter.specialSfxUrl
                                ? draftFighter.specialSfxUrl.split('/').pop()
                                : 'Default electric surge synth'}
                            </span>
                          </div>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                audioEngine.ensureUnlocked();
                                audioEngine.playSpecialEffectSfx(draftFighter);
                              }}
                              className="flex items-center gap-1 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-bold uppercase text-slate-950 hover:bg-cyan-400"
                            >
                              <Play className="h-3.5 w-3.5" />
                              Test Special SFX
                            </button>
                            <label className="flex cursor-pointer items-center gap-1 rounded-lg border border-amber-400/50 bg-amber-400/15 px-3 py-1.5 text-xs font-bold uppercase text-amber-200 hover:bg-amber-400/25">
                              <Upload className="h-3.5 w-3.5" />
                              Upload Effect MP3
                              <input
                                type="file"
                                accept=".mp3,.wav,.ogg,.m4a"
                                className="hidden"
                                onChange={async (e) => {
                                  const file = e.target.files?.[0];
                                  if (!file) return;
                                  const url = await uploadFile(file);
                                  if (url) {
                                    setDraftFighter({ ...draftFighter, specialSfxUrl: url });
                                    showToast('Uploaded custom 440V special SFX MP3!');
                                  }
                                }}
                              />
                            </label>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  <div className="flex items-center justify-between">
                    <div className="text-xs text-slate-300">
                      Upload custom <code className="text-cyan-300">.mp3/.wav</code> clips per
                      trigger OR enter Rayalaseema dialogue text to test bass-boosted AI voice.
                    </div>
                    <label className="flex items-center gap-2 text-xs text-slate-300">
                      TTS Pitch:
                      <input
                        type="range"
                        min={0.6}
                        max={1.25}
                        step={0.02}
                        value={draftFighter.voicePitch ?? (draftFighter.gender === 'male' ? 0.84 : 1.0)}
                        onChange={(e) =>
                          setDraftFighter({ ...draftFighter, voicePitch: Number(e.target.value) })
                        }
                        className="w-24 accent-amber-400"
                      />
                    </label>
                  </div>

                  {VOICE_TRIGGERS.map((vt) => {
                    const entry = draftFighter.voices[vt.id] || { text: '' };
                    return (
                      <div
                        key={vt.id}
                        className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-hud text-sm font-bold uppercase text-amber-300">
                            {vt.label}
                          </span>
                          {entry.audioUrl && (
                            <span className="text-[10px] text-emerald-300">
                              Custom audio bound: {entry.audioUrl.split('/').pop()}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-col gap-2 sm:flex-row">
                          <input
                            className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                            value={entry.text}
                            placeholder="Enter Rayalaseema slang dialogue..."
                            onChange={(e) =>
                              setDraftFighter({
                                ...draftFighter,
                                voices: {
                                  ...draftFighter.voices,
                                  [vt.id]: { ...entry, text: e.target.value },
                                },
                              })
                            }
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              audioEngine.ensureUnlocked();
                              if (entry.audioUrl) {
                                await audioEngine.playVoiceUrl(entry.audioUrl, draftFighter.audioFx);
                              } else {
                                const res = await audioEngine.playTtsPreview(
                                  entry.text,
                                  draftFighter.gender,
                                  draftFighter.voicePitch,
                                  draftFighter.audioFx
                                );
                                if (res.audioUrl) {
                                  setDraftFighter({
                                    ...draftFighter,
                                    voices: {
                                      ...draftFighter.voices,
                                      [vt.id]: { ...entry, audioUrl: res.audioUrl },
                                    },
                                  });
                                }
                              }
                            }}
                            className="flex items-center justify-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-2 text-xs font-bold uppercase text-slate-950 hover:bg-cyan-400"
                          >
                            <Play className="h-3.5 w-3.5" />
                            Test FX Voice
                          </button>
                          <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-400/15 px-3 py-2 text-xs font-bold uppercase text-amber-200 hover:bg-amber-400/25">
                            <Upload className="h-3.5 w-3.5" />
                            Upload MP3/WAV
                            <input
                              type="file"
                              accept=".mp3,.wav,.ogg,.m4a"
                              className="hidden"
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                const url = await uploadFile(file);
                                if (url) {
                                  setDraftFighter({
                                    ...draftFighter,
                                    voices: {
                                      ...draftFighter.voices,
                                      [vt.id]: { ...entry, audioUrl: url },
                                    },
                                  });
                                  showToast(`Uploaded ${vt.label} clip!`);
                                }
                              }}
                            />
                          </label>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl border border-cyan-400/60 bg-slate-950 px-4 py-2.5 text-sm font-semibold text-cyan-200 shadow-2xl">
          {toast}
        </div>
      )}
    </div>
  );
};
