// FUSION's sound: tiny WebAudio blips, no audio files, no network.
// Every sound is a short oscillator note; the game stays silent until the
// player first interacts (browsers require a gesture before audio).
let ctx = null;
let muted = false;

function ensureCtx() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

function blip(freq, seconds, type = 'sine', volume = 0.12, when = 0) {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac) return;
  if (ac.state === 'suspended') void ac.resume();
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  const t = ac.currentTime + when;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(t);
  osc.stop(t + seconds + 0.02);
}

export function playKey() { blip(660, 0.05, 'sine', 0.05); }
export function playRight() { blip(523, 0.09, 'sine', 0.1); blip(784, 0.14, 'sine', 0.1, 0.08); }
export function playWrong() { blip(196, 0.18, 'sawtooth', 0.06); }
export function playWin() { [523, 659, 784, 1047].forEach((f, i) => blip(f, 0.16, 'sine', 0.1, i * 0.11)); }
export function playLose() { [392, 330, 262].forEach((f, i) => blip(f, 0.2, 'triangle', 0.09, i * 0.14)); }
export function playHint() { blip(880, 0.08, 'sine', 0.07); }

export function isMuted() { return muted; }
export function toggleMute() {
  muted = !muted;
  return muted;
}
