export type Gender = 'male' | 'female';

export type WeaponId =
  | 'pipe_wrench'
  | 'soldering_iron'
  | 'multimeter_whip'
  | 'tesla_gauntlets'
  | 'oscilloscope_shield';

export type StageId = 'academic_corridor' | 'eee_power_lab' | 'campus_ground';

export type AiDifficulty = 'easy' | 'medium' | 'hard';

export type SpecialEffectId =
  | 'lightning_storm'
  | 'plasma_vortex'
  | 'fire_volt_meteor'
  | 'ground_quake'
  | 'blackout_tesla_cage'
  | 'shockwave_pillars'
  | 'laser_beam'
  | 'chain_arcs'
  | 'ice_volt_shatter'
  | 'emp_dome'
  | 'twin_tornado'
  | 'supernova_burst';

export interface SpecialEffectMeta {
  id: SpecialEffectId;
  name: string;
  description: string;
  defaultColor: string;
  triggersBlackout?: boolean;
}

export interface AudioFxSettings {
  bassBoostDb: number;
  pitchRate: number;
  echoAmount: number;
  reverbAmount: number;
  distortion: number;
  volume: number;
}

export type VoiceTrigger = 'select' | 'intro' | 'attack' | 'special' | 'ko';

export type FighterAnimState =
  | 'idle'
  | 'walk'
  | 'dash'
  | 'jump'
  | 'block'
  | 'light_attack'
  | 'heavy_attack'
  | 'special'
  | 'hit'
  | 'ko'
  | 'victory';

export interface FighterStats {
  speed: number;
  power: number;
  voltage: number;
}

export interface FighterOutfit {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  skinColor: string;
  hairColor: string;
  pantColor: string;
  shoeColor: string;
}

export interface VoicePack {
  select?: { text: string; audioUrl?: string };
  intro?: { text: string; audioUrl?: string };
  attack?: { text: string; audioUrl?: string };
  special?: { text: string; audioUrl?: string };
  ko?: { text: string; audioUrl?: string };
}

export interface FighterConfig {
  id: string;
  name: string;
  shortName: string;
  dept: string;
  gender: Gender;
  weaponId: WeaponId;
  arcColor: string;
  specialEffectId?: SpecialEffectId;
  specialSfxUrl?: string | null;
  audioFx?: AudioFxSettings;
  stats: FighterStats;
  outfit: FighterOutfit;
  customModelUrl?: string | null;
  customHeadModelUrl?: string | null;
  customFaceTextureUrl?: string | null;
  voicePitch?: number;
  voices: VoicePack;
  tagline: string;
}

export interface StageConfig {
  id: StageId;
  name: string;
  subtitle: string;
  ambientHint: string;
}

export interface WeaponConfig {
  id: WeaponId;
  name: string;
  shortLabel: string;
  damageBonus: number;
  range: number;
  blockBonus: number;
  description: string;
}

export interface EmoteLine {
  id: string;
  label: string;
  text: string;
}

export interface GameConfig {
  gameTitle: string;
  collegeName: string;
  tagline: string;
  roundBannerPrefix: string;
  fightBannerText: string;
  koBannerText: string;
  shortCircuitBannerText: string;
  specialMoveName: string;
  specialMeterLabel: string;
  winnerBannerText: string;
  rematchDelayMs: number;
  announcerSlang: {
    intro: string[];
    combo: string[];
    heavy: string[];
    block: string[];
    special: string[];
    ko: string[];
  };
  emotes: EmoteLine[];
  stages: StageConfig[];
  weapons: WeaponConfig[];
}

export interface PlayerInput {
  left: boolean;
  right: boolean;
  jump: boolean;
  block: boolean;
  light: boolean;
  heavy: boolean;
  dash: boolean;
  special: boolean;
}

export interface FighterRuntimeState {
  slot: 0 | 1;
  socketId: string;
  nickname: string;
  fighterId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  surge: number;
  maxSurge: number;
  state: FighterAnimState;
  stateTimer: number;
  comboCount: number;
  comboTimer: number;
  hitFlash: number;
  auraActive: boolean;
  dashCooldown: number;
  attackCooldown: number;
  attackHitApplied: boolean;
  attackVariant: 'none' | 'light' | 'heavy' | 'special' | 'flurry';
  specialPhase: number;
  roundWins: number;
  setsWon: number;
  score: number;
  ready: boolean;
  emoteText: string | null;
  emoteTimer: number;
  lastSeq: number;
}

export interface CombatEvent {
  id: number;
  type:
    | 'hit'
    | 'block'
    | 'counter_shock'
    | 'dash'
    | 'special_start'
    | 'blackout'
    | 'ko'
    | 'round_intro'
    | 'fight_start'
    | 'emote'
    | 'slang';
  attackerSlot?: 0 | 1;
  targetSlot?: 0 | 1;
  x: number;
  y: number;
  targetX?: number;
  damage?: number;
  combo?: number;
  color?: string;
  specialEffectId?: SpecialEffectId;
  text?: string;
  heavy?: boolean;
  shortCircuit?: boolean;
  timestamp: number;
}

export interface RoomStateSnapshot {
  roomCode: string;
  isAiMode: boolean;
  aiDifficulty: AiDifficulty;
  phase: 'lobby' | 'fighting';
  roundPhase: 'intro' | 'active' | 'ko_slowmo' | 'ko_banner' | 'match_winner';
  roundNumber: number;
  matchNumber: number;
  isFinalRound: boolean;
  matchWinnerSlot: 0 | 1 | null;
  roundTimer: number;
  phaseTimer: number;
  stageId: StageId;
  timeScale: number;
  blackout: number;
  winnerSlot: 0 | 1 | null;
  bannerText: string;
  bannerSubtext: string;
  players: [FighterRuntimeState | null, FighterRuntimeState | null];
  events: CombatEvent[];
  serverTime: number;
}
