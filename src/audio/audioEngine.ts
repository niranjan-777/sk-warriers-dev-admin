import { apiUrl, mediaUrl } from '../api';
import { AudioFxSettings, FighterConfig, Gender, VoiceTrigger } from '../types';

export const DEFAULT_AUDIO_FX: AudioFxSettings = {
  bassBoostDb: 10,
  pitchRate: 1.0,
  echoAmount: 0.14,
  reverbAmount: 0.12,
  distortion: 0.08,
  volume: 1.0,
};

function makeDistortionCurve(amount: number): Float32Array<ArrayBuffer> {
  const k = Math.max(0, amount) * 85;
  const n = 256;
  const buf = new ArrayBuffer(n * 4);
  const curve = new Float32Array(buf);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = k === 0 ? x : ((3 + k) * x * 20 * (Math.PI / 180)) / (Math.PI + k * Math.abs(x));
  }
  return curve;
}

/**
 * Dual-Voice & Customizable FX Arcade Audio Engine:
 * Every uploaded MP3/WAV clip & special SFX routes through a customizable per-fighter
 * Web Audio pipeline:
 *   Source (pitchRate) -> Bass Low-Shelf (120Hz, dB) -> Presence -> Distortion ->
 *   Dry/Echo (Delay + Feedback) + Reverb (procedural IR Convolver) -> Compressor -> Volume
 */
class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private reverbBuffer: AudioBuffer | null = null;
  private muted = false;
  private volume = 0.85;
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private audioCache = new Map<string, AudioBuffer>();

  public ensureUnlocked() {
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = 0.22;
      this.bgmGain.connect(this.masterGain);

      // Procedural stadium/hall impulse response for Reverb FX slider
      const len = Math.floor(this.ctx.sampleRate * 1.45);
      const ir = this.ctx.createBuffer(2, len, this.ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch);
        for (let i = 0; i < len; i++) {
          d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
        }
      }
      this.reverbBuffer = ir;
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => undefined);
    }
  }

  public isMuted() {
    return this.muted;
  }

  public setMuted(m: boolean) {
    this.muted = m;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(m ? 0 : this.volume, this.ctx.currentTime, 0.03);
    }
    if (m && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  public setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.03);
    }
  }

  public async preloadClip(url?: string | null) {
    if (!url || this.audioCache.has(url)) return;
    this.ensureUnlocked();
    if (!this.ctx) return;
    try {
      const resolved = mediaUrl(url) || url;
      const resp = await fetch(resolved);
      if (!resp.ok) return;
      const buf = await resp.arrayBuffer();
      const decoded = await this.ctx.decodeAudioData(buf);
      this.audioCache.set(url, decoded);
    } catch {
      // Ignore missing optional clips
    }
  }

  public async playVoiceUrl(url: string, fxOverride?: Partial<AudioFxSettings>): Promise<boolean> {
    if (this.muted) return false;
    this.ensureUnlocked();
    if (!this.ctx || !this.masterGain) return false;
    const fx: AudioFxSettings = { ...DEFAULT_AUDIO_FX, ...(fxOverride || {}) };

    try {
      if (!this.audioCache.has(url)) {
        await this.preloadClip(url);
      }
      const buffer = this.audioCache.get(url);
      if (!buffer) return false;

      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.playbackRate.value = Math.max(0.6, Math.min(1.5, fx.pitchRate));

      const lowShelf = this.ctx.createBiquadFilter();
      lowShelf.type = 'lowshelf';
      lowShelf.frequency.value = 120;
      lowShelf.gain.value = Math.max(-8, Math.min(22, fx.bassBoostDb));

      const presence = this.ctx.createBiquadFilter();
      presence.type = 'peaking';
      presence.frequency.value = 2200;
      presence.Q.value = 1.2;
      presence.gain.value = 2.6;

      const shaper = this.ctx.createWaveShaper();
      shaper.curve = makeDistortionCurve(fx.distortion);
      shaper.oversample = '2x';

      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 14;
      comp.ratio.value = 4.2;

      const outGain = this.ctx.createGain();
      outGain.gain.value = Math.max(0.05, Math.min(1.8, fx.volume));

      // Chain: Source -> Bass -> Presence -> Distortion -> Out
      src.connect(lowShelf);
      lowShelf.connect(presence);
      presence.connect(shaper);
      shaper.connect(comp);
      comp.connect(outGain);
      outGain.connect(this.masterGain);

      // Echo feedback send
      if (fx.echoAmount > 0.02) {
        const delay = this.ctx.createDelay(1.0);
        delay.delayTime.value = 0.22;
        const feedback = this.ctx.createGain();
        feedback.gain.value = Math.min(0.65, fx.echoAmount * 0.72);
        const wet = this.ctx.createGain();
        wet.gain.value = fx.echoAmount * 0.65;
        comp.connect(delay);
        delay.connect(feedback);
        feedback.connect(delay);
        delay.connect(wet);
        wet.connect(this.masterGain);
      }

      // Reverb send
      if (fx.reverbAmount > 0.02 && this.reverbBuffer) {
        const conv = this.ctx.createConvolver();
        conv.buffer = this.reverbBuffer;
        const wet = this.ctx.createGain();
        wet.gain.value = fx.reverbAmount * 0.75;
        comp.connect(conv);
        conv.connect(wet);
        wet.connect(this.masterGain);
      }

      src.start();
      return true;
    } catch {
      return false;
    }
  }

  public speakFallback(text: string, gender: Gender, pitchOverride?: number) {
    if (this.muted || !text.trim() || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      const voices = window.speechSynthesis.getVoices();
      const preferred =
        voices.find(
          (v) =>
            v.lang.toLowerCase().includes('en-in') &&
            (gender === 'female'
              ? /female|heera|neerja|priya|aditi|samantha/i.test(v.name)
              : /male|ravi|prabhat|rishi|daniel/i.test(v.name))
        ) ||
        voices.find((v) => v.lang.toLowerCase().includes('en-in')) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('en'));

      if (preferred) utter.voice = preferred;
      utter.lang = 'en-IN';
      utter.pitch = pitchOverride ?? (gender === 'male' ? 0.72 : 1.02);
      utter.rate = 1.08;
      utter.volume = Math.min(1, this.volume);
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore synthesis errors
    }
  }

  public async playFighterVoice(fighter: FighterConfig | undefined, trigger: VoiceTrigger) {
    if (!fighter || this.muted) return;
    const line = fighter.voices?.[trigger];
    if (line?.audioUrl) {
      const played = await this.playVoiceUrl(line.audioUrl, fighter.audioFx);
      if (played) return;
    }
    if (line?.text) {
      this.speakFallback(line.text, fighter.gender, fighter.voicePitch);
    }
  }

  public async playSpecialEffectSfx(fighter: FighterConfig | undefined) {
    if (this.muted) return;
    if (fighter?.specialSfxUrl) {
      const played = await this.playVoiceUrl(fighter.specialSfxUrl, fighter.audioFx);
      if (played) return;
    }
    this.playSpecialSurge();
  }

  public async playTtsPreview(
    text: string,
    gender: Gender,
    pitch?: number,
    fx?: Partial<AudioFxSettings>
  ): Promise<{ ok?: boolean; audioUrl?: string; provider?: string }> {
    this.ensureUnlocked();
    try {
      const resp = await fetch(apiUrl('/api/tts'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, gender }),
      });
      const data = (await resp.json()) as { audioUrl?: string; provider?: string };
      if (data.audioUrl) {
        const ok = await this.playVoiceUrl(data.audioUrl, fx);
        if (ok) return data;
      }
      this.speakFallback(text, gender, pitch);
      return data;
    } catch {
      this.speakFallback(text, gender, pitch);
      return { ok: true, provider: 'client_webspeech_fallback' };
    }
  }

  public playHit(heavy = false) {
    if (this.muted) return;
    this.ensureUnlocked();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = heavy ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(heavy ? 185 : 220, now);
    osc.frequency.exponentialRampToValueAtTime(heavy ? 36 : 58, now + (heavy ? 0.22 : 0.12));
    g.gain.setValueAtTime(heavy ? 0.52 : 0.34, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.24 : 0.13));
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.25);

    this.playNoiseBurst(heavy ? 0.16 : 0.08, heavy ? 1900 : 2800, heavy ? 0.35 : 0.22);
    if (heavy) this.playElectricZap(0.18);
  }

  public playBlock() {
    if (this.muted) return;
    this.ensureUnlocked();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.1);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playDash() {
    if (this.muted) return;
    this.ensureUnlocked();
    this.playNoiseBurst(0.14, 1400, 0.16);
    this.playElectricZap(0.09);
  }

  public playElectricZap(dur = 0.2) {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const mod = this.ctx.createOscillator();
    const modGain = this.ctx.createGain();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(260, now + dur);
    mod.type = 'square';
    mod.frequency.value = 55;
    modGain.gain.value = 420;
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    mod.connect(modGain);
    modGain.connect(osc.frequency);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    mod.start(now);
    osc.stop(now + dur + 0.02);
    mod.stop(now + dur + 0.02);
  }

  public playSpecialSurge() {
    if (this.muted) return;
    this.ensureUnlocked();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.45);
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.68);
    this.playElectricZap(0.45);
  }

  public playKO() {
    if (this.muted) return;
    this.ensureUnlocked();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const sub = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(140, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 0.95);
    g.gain.setValueAtTime(0.75, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.05);
    sub.connect(g);
    g.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 1.1);
    this.playNoiseBurst(0.45, 900, 0.36);
    this.playElectricZap(0.55);
  }

  private playNoiseBurst(duration: number, freq: number, level: number) {
    if (!this.ctx || !this.masterGain) return;
    const sampleRate = this.ctx.sampleRate;
    const count = Math.floor(sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, count, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < count; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / count);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 1.4;
    const g = this.ctx.createGain();
    g.gain.value = level;
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start();
  }

  public startBgm() {
    this.ensureUnlocked();
    if (this.bgmTimer !== null) return;
    const stepMs = (60 / 132 / 4) * 1000;
    const kick = [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 0, 0];
    const tasha = [0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1];
    const bass = [73.42, 0, 0, 73.42, 82.41, 0, 73.42, 0, 98.0, 0, 87.31, 0, 82.41, 0, 73.42, 0];

    this.bgmTimer = window.setInterval(() => {
      if (this.muted || !this.ctx || !this.bgmGain || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const idx = this.bgmStep % 16;

      if (kick[idx]) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(118, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
        g.gain.setValueAtTime(0.45, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
        osc.connect(g);
        g.connect(this.bgmGain);
        osc.start(now);
        osc.stop(now + 0.14);
      }

      if (tasha[idx]) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(idx % 4 === 2 ? 520 : 390, now);
        osc.frequency.exponentialRampToValueAtTime(190, now + 0.055);
        g.gain.setValueAtTime(0.2, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        osc.connect(g);
        g.connect(this.bgmGain);
        osc.start(now);
        osc.stop(now + 0.065);
      }

      if (bass[idx] > 0) {
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.value = bass[idx];
        filter.type = 'lowpass';
        filter.frequency.value = 460;
        g.gain.setValueAtTime(0.18, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.connect(filter);
        filter.connect(g);
        g.connect(this.bgmGain);
        osc.start(now);
        osc.stop(now + 0.2);
      }
      this.bgmStep += 1;
    }, stepMs);
  }

  public stopBgm() {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}

export const audioEngine = new AudioEngine();
