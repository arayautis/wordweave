// Tiny synth sounds, made with WebAudio at runtime: no audio files,
// no network, and a mute toggle on every screen.
import { MUTE_KEY } from './config.js';

let ctx = null;
let muted = false;
try {
  muted = window.localStorage.getItem(MUTE_KEY) === '1';
} catch {
  muted = false;
}

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  try {
    window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    // ignore
  }
  return muted;
}

function ensureCtx() {
  if (!ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    } catch {
      ctx = null;
    }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function tone(freq, dur, type = 'sine', vol = 0.12, when = 0) {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac) return;
  const t0 = ac.currentTime + when;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export function playClick() {
  tone(620, 0.06, 'triangle', 0.07);
}

export function playLetter() {
  tone(520 + Math.random() * 120, 0.05, 'triangle', 0.06);
}

export function playWord() {
  tone(523, 0.1, 'sine', 0.12);
  tone(659, 0.1, 'sine', 0.12, 0.07);
  tone(784, 0.16, 'sine', 0.12, 0.14);
}

export function playKnot() {
  tone(880, 0.08, 'sine', 0.1);
  tone(1175, 0.14, 'sine', 0.1, 0.06);
}

export function playBad() {
  tone(180, 0.18, 'sawtooth', 0.06);
}

export function playWin() {
  [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'sine', 0.12, i * 0.09));
}

export function playTick() {
  tone(980, 0.04, 'square', 0.04);
}
