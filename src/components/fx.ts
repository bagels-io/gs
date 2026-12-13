"use client";

// Tiny sound + confetti effects with no dependencies. Audio has to be
// unlocked from a tap on iOS, so call unlockAudio() inside click handlers.

let ctx: AudioContext | null = null;

export function unlockAudio() {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
  } catch {}
}

function out(): AudioContext | null {
  return ctx;
}

type Wave = OscillatorType;

// One note: optional pitch slide from `freq` to `to`.
function tone(freq: number, start: number, dur: number, gain = 0.2, type: Wave = "triangle", to?: number) {
  const c = out();
  if (!c) return;
  const t = c.currentTime + start;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(c.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

// Filtered white noise: whooshes, cymbals, drum hits.
function noise(start: number, dur: number, gain: number, filter: BiquadFilterType, freq: number, toFreq?: number) {
  const c = out();
  if (!c) return;
  const t = c.currentTime + start;
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = filter;
  f.frequency.setValueAtTime(freq, t);
  if (toFreq) f.frequency.exponentialRampToValueAtTime(toFreq, t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(c.destination);
  src.start(t);
}

const chord = (freqs: number[], start: number, dur: number, gain: number, type: Wave = "sawtooth") =>
  freqs.forEach((f) => tone(f, start, dur, gain / freqs.length, type));

export const sfx = {
  tap: () => tone(1200, 0, 0.04, 0.08, "sine"),

  start: () => {
    noise(0, 0.5, 0.25, "bandpass", 300, 3000);
    tone(200, 0, 0.45, 0.08, "sine", 800);
  },

  beep: () => tone(660, 0, 0.15, 0.22, "square"),

  go: () => {
    chord([523, 659, 784, 1047], 0, 0.7, 0.35);
    noise(0, 0.8, 0.18, "highpass", 6000);
  },

  minute: () => [1568, 1976, 2349].forEach((f, i) => tone(f, i * 0.09, 0.5, 0.1, "sine")),

  heartbeat: () => {
    tone(70, 0, 0.12, 0.5, "sine", 40);
    tone(70, 0.18, 0.12, 0.35, "sine", 40);
  },

  // First player: bright sparkly arpeggio up.
  p1Win: () => {
    [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(f, i * 0.07, 0.35, 0.16, "triangle"));
    [2637, 3136].forEach((f, i) => tone(f, 0.4 + i * 0.08, 0.5, 0.08, "sine"));
  },

  // Second player: brassy "da-da-da-DAAA".
  p2Win: () => {
    [0, 0.13, 0.26].forEach((t) => chord([392, 494, 587], t, 0.11, 0.3));
    chord([523, 659, 784], 0.42, 0.8, 0.35);
    noise(0.42, 0.25, 0.25, "lowpass", 200);
  },

  record: () => {
    // Snare roll building up, then a big fanfare with a crash.
    for (let i = 0; i < 16; i++) noise(i * 0.05, 0.05, 0.05 + i * 0.012, "bandpass", 2500);
    const t = 0.85;
    chord([523, 659, 784], t, 0.2, 0.35);
    chord([587, 740, 880], t + 0.22, 0.2, 0.35);
    chord([659, 831, 988, 1319], t + 0.44, 1.2, 0.45);
    noise(t + 0.44, 1.3, 0.25, "highpass", 5000);
  },

  pb: () => [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, 0.55 + i * 0.06, 0.3, 0.1, "sine")),

  // Sad trombone: wah wah wah waaah.
  skip: () => {
    [
      [392, 370],
      [370, 349],
      [349, 330],
    ].forEach(([a, b], i) => tone(a, i * 0.4, 0.36, 0.2, "sawtooth", b));
    tone(330, 1.2, 1.0, 0.2, "sawtooth", 290);
  },

  undo: () => tone(900, 0, 0.3, 0.15, "square", 180),

  reveal: () => {
    [1319, 1568, 1760, 2093, 2349, 2637, 3136].forEach((f, i) => tone(f, i * 0.045, 0.4, 0.07, "sine"));
    noise(0, 0.6, 0.06, "highpass", 8000);
  },

  hint: () => {
    tone(988, 0, 0.12, 0.14, "sine");
    tone(1480, 0.08, 0.35, 0.12, "sine");
  },

  hide: () => tone(700, 0, 0.12, 0.08, "sine", 350),
};

export function confetti(colors: string[], amount = 140) {
  const canvas = document.createElement("canvas");
  canvas.className = "confetti";
  const dpr = window.devicePixelRatio || 1;
  canvas.width = innerWidth * dpr;
  canvas.height = innerHeight * dpr;
  document.body.appendChild(canvas);
  const c = canvas.getContext("2d")!;
  c.scale(dpr, dpr);

  const bits = Array.from({ length: amount }, () => ({
    x: innerWidth / 2 + (Math.random() - 0.5) * innerWidth * 0.4,
    y: innerHeight * 0.55,
    vx: (Math.random() - 0.5) * 14,
    vy: -8 - Math.random() * 12,
    r: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 0.4,
    w: 6 + Math.random() * 6,
    h: 8 + Math.random() * 8,
    color: colors[Math.floor(Math.random() * colors.length)],
  }));

  const start = performance.now();
  function frame(t: number) {
    c.clearRect(0, 0, innerWidth, innerHeight);
    for (const b of bits) {
      b.vy += 0.35;
      b.vx *= 0.99;
      b.x += b.vx;
      b.y += b.vy;
      b.r += b.vr;
      c.save();
      c.translate(b.x, b.y);
      c.rotate(b.r);
      c.fillStyle = b.color;
      c.fillRect(-b.w / 2, -b.h / 2, b.w, b.h * Math.abs(Math.cos(b.r * 2)));
      c.restore();
    }
    if (t - start < 3500) requestAnimationFrame(frame);
    else canvas.remove();
  }
  requestAnimationFrame(frame);
}
