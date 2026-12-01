// Sound, synthesized live with WebAudio: no audio files, no network, nothing to load.
// Every effect is a few oscillators or a burst of filtered noise, and the fire gets a
// soft crackle loop that follows the keeper when a campfire is near.
let ctx = null;
let muted = false;
let crackle = null;

function ensure() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
  } catch {
    ctx = null;
  }
  return ctx;
}

export function unlockAudio() {
  const c = ensure();
  if (c && c.state === 'suspended') c.resume();
}

export function toggleMute() {
  muted = !muted;
  if (crackle) crackle.gain.gain.value = muted ? 0 : 0.05;
  return muted;
}

function tone(freq, dur, type, vol, slideTo) {
  if (muted) return;
  const c = ensure();
  if (!c) return;
  const t = c.currentTime;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noiseBurst(dur, vol, freq) {
  if (muted) return;
  const c = ensure();
  if (!c) return;
  const t = c.currentTime;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = freq;
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(c.destination);
  src.start(t);
}

function startCrackle() {
  if (crackle || muted) return;
  const c = ensure();
  if (!c) return;
  const len = c.sampleRate * 2;
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 900;
  f.Q.value = 0.6;
  const g = c.createGain();
  g.gain.value = 0.05;
  const lfo = c.createOscillator();
  lfo.frequency.value = 7;
  const lfoGain = c.createGain();
  lfoGain.gain.value = 0.02;
  lfo.connect(lfoGain).connect(g.gain);
  src.connect(f).connect(g).connect(c.destination);
  src.start();
  lfo.start();
  crackle = { src, gain: g };
}

function stopCrackle() {
  if (!crackle) return;
  try { crackle.src.stop(); } catch { /* already stopped */ }
  crackle = null;
}

/** Play one game event's sound. Called once per event by the main loop. */
export function playEvent(name) {
  switch (name) {
    case 'chop': noiseBurst(0.09, 0.25, 900); tone(140, 0.08, 'triangle', 0.2, 70); break;
    case 'pickup': tone(660, 0.07, 'sine', 0.18, 990); break;
    case 'eat': tone(520, 0.09, 'sine', 0.2, 380); tone(380, 0.12, 'sine', 0.16, 300); break;
    case 'swing': noiseBurst(0.12, 0.12, 2400); break;
    case 'hit': tone(220, 0.1, 'square', 0.16, 110); noiseBurst(0.06, 0.14, 1600); break;
    case 'hurt': tone(180, 0.25, 'sawtooth', 0.22, 60); break;
    case 'wolfDie': tone(320, 0.3, 'sawtooth', 0.16, 70); break;
    case 'howl': tone(392, 0.9, 'sine', 0.12, 587); tone(392, 0.9, 'sine', 0.08, 523); break;
    case 'chew': noiseBurst(0.1, 0.2, 500); break;
    case 'break': noiseBurst(0.3, 0.3, 700); tone(90, 0.25, 'triangle', 0.25, 45); break;
    case 'build': tone(440, 0.08, 'triangle', 0.2); tone(554, 0.1, 'triangle', 0.2); tone(659, 0.14, 'triangle', 0.2); break;
    case 'dusk': tone(233, 0.8, 'sine', 0.14, 220); tone(311, 0.8, 'sine', 0.1, 294); break;
    case 'dawn': tone(523, 0.4, 'sine', 0.14); tone(659, 0.4, 'sine', 0.12); tone(784, 0.6, 'sine', 0.12); break;
    case 'sleep': tone(330, 0.5, 'sine', 0.1, 262); break;
    case 'win': [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.18), i * 140)); break;
    case 'lose': [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'sine', 0.16), i * 180)); break;
    case 'starve': tone(140, 0.15, 'sine', 0.1, 110); break;
    default: break;
  }
}

/** The fire crackles only while a lit campfire is close to the keeper. */
export function updateFireSound(nearFire) {
  if (nearFire) startCrackle();
  else stopCrackle();
}
