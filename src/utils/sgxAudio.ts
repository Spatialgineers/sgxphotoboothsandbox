import { SGX_ASSET_PROXY, SGX_PILLAR_VOICES } from '../data/sgxCatalog';
import { PillarKey } from '../types/sgx';

export type SgxSfxId = 'click' | 'confirm' | 'error' | 'premio' | 'transicion';

let audioCtx: AudioContext | null = null;
let currentVoiceAudio: HTMLAudioElement | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (Ctx) {
      audioCtx = new Ctx();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/**
 * Deterministic SGX Summit 2026 UI SFX synthesizer (following `sgx-ui-sfx-bfxr` MCP skill:
 * click 0.066s, confirm 0.516s, error 0.130s, premio 0.534s, transicion 0.386s).
 */
export function playSgxSfx(id: SgxSfxId, muted = false): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  if (id === 'click') {
    // Bfxr / blip_select (0.066s)
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.065);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.066);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.066);
  } else if (id === 'confirm') {
    // Jinglr / confirm (0.516s two-note rising arpeggio)
    const notes = [523.25, 659.25, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t0 = now + idx * 0.11;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.11, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.29);
    });
  } else if (id === 'premio') {
    // Bfxr / pickup_coin (0.534s bright reward chime)
    const notes = [783.99, 987.77, 1174.66, 1567.98];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t0 = now + idx * 0.085;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.12, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.26);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.27);
    });
  } else if (id === 'transicion') {
    // Transfxr / bright_whistles (0.386s telemetry sweep)
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(1120, now + 0.38);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.386);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.386);
  } else if (id === 'error') {
    // Bfxr / hit_hurt (0.130s low buzz)
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(170, now);
    osc.frequency.linearRampToValueAtTime(95, now + 0.13);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }
}

/**
 * Plays the official Spatialgineers MCP Highcoon Pillar Voice MP3
 * (`https://summit.spatialgineers.com/audio/voces-pilares/sgx-<pillar>-voz-highcoon.mp3`).
 */
export function playPillarHighcoonVoice(pillar: PillarKey, muted = false): void {
  if (muted || typeof window === 'undefined') return;
  try {
    if (currentVoiceAudio) {
      currentVoiceAudio.pause();
      currentVoiceAudio = null;
    }
    const rawUrl = SGX_PILLAR_VOICES[pillar];
    const audio = new Audio(SGX_ASSET_PROXY(rawUrl));
    audio.volume = 0.85;
    currentVoiceAudio = audio;
    audio.play().catch(() => {});
  } catch {
    // ignore autoplay restriction
  }
}
