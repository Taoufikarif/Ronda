import { loadPreference, savePreference } from './storage';

// Sons du jeu. Cartes : vrais enregistrements (CC0, voir assets/sounds/LICENCE.txt).
// Luth (oud) et darbouka : fabriqués en direct par le code.

export type Sound =
  | 'deal' | 'place' | 'take' | 'ronda' | 'tringa' | 'bouahed' | 'missa' | 'zouje' | 'bkhamsa' | 'baachra'
  | 'turn' | 'tick' | 'round' | 'win' | 'lose';

type Out = { ctx: BaseAudioContext; to: AudioNode };

// Gamme hijaz sur ré.
const N = { A2: 110, D3: 146.83, A3: 220, D4: 293.66, Eb4: 311.13, Fs4: 369.99, G4: 392, A4: 440, Bb4: 466.16, C5: 523.25, D5: 587.33 };

const gainNode = ({ ctx, to }: Out, value: number): GainNode => {
  const g = ctx.createGain();
  g.gain.value = value;
  g.connect(to);
  return g;
};

const strings = new Map<string, AudioBuffer>();
/** Corde pincée (méthode de Karplus-Strong). */
const stringBuffer = (ctx: BaseAudioContext, freq: number): AudioBuffer => {
  const key = `${freq}@${ctx.sampleRate}`;
  const cached = strings.get(key);
  if (cached) return cached;
  const rate = ctx.sampleRate;
  const size = Math.round(rate * 1.3);
  const buffer = ctx.createBuffer(1, size, rate);
  const out = buffer.getChannelData(0);
  const period = rate / freq - 1; // le filtre de la boucle retarde d'un échantillon
  const n = Math.floor(period);
  const frac = period - n;
  const line = new Float32Array(n + 1);
  let smooth = 0;
  for (let i = 0; i <= n; i++) { smooth += 0.55 * ((Math.random() * 2 - 1) - smooth); line[i] = smooth; }
  const mean = line.reduce((sum, v) => sum + v, 0) / line.length;
  for (let i = 0; i <= n; i++) line[i] -= mean;
  const damping = Math.pow(0.001, 1 / (freq * 4)); // la corde s'éteint en deux secondes environ
  let last = 0;
  for (let i = 0; i < size; i++) {
    const a = line[i % (n + 1)];
    const b = line[(i + 1) % (n + 1)];
    const value = a * frac + b * (1 - frac);
    out[i] = value;
    last = damping * (0.5 * value + 0.5 * last);
    line[i % (n + 1)] = last;
  }
  const peak = out.reduce((m, v) => Math.max(m, Math.abs(v)), 0.001);
  for (let i = 0; i < size; i++) out[i] = (out[i] / peak) * Math.min(1, (size - i) / (rate * 0.1));
  strings.set(key, buffer);
  return buffer;
};

/** Note de luth : deux cordes à peine désaccordées. */
const oud = (o: Out, freq: number, at: number, volume = 0.5) => {
  [1, 1.004].forEach((detune, i) => {
    const s = o.ctx.createBufferSource();
    s.buffer = stringBuffer(o.ctx, freq);
    s.playbackRate.value = detune;
    s.connect(gainNode(o, volume * (i ? 0.45 : 0.75)));
    s.start(at + i * 0.006);
  });
};

let noiseBuffer: AudioBuffer | null = null;
const noise = (o: Out, at: number, length: number, type: BiquadFilterType, from: number, to: number, volume: number, attack = 0.002) => {
  const { ctx } = o;
  if (!noiseBuffer || noiseBuffer.sampleRate !== ctx.sampleRate) {
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const s = ctx.createBufferSource();
  s.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.Q.value = 0.9;
  filter.frequency.setValueAtTime(from, at);
  filter.frequency.exponentialRampToValueAtTime(to, at + length);
  const g = gainNode(o, 0);
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(volume, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0008, at + length);
  s.connect(filter).connect(g);
  s.start(at, Math.random() * 0.5, length + 0.02);
};

const tone = (o: Out, at: number, from: number, to: number, length: number, volume: number) => {
  const s = o.ctx.createOscillator();
  s.frequency.setValueAtTime(from, at);
  s.frequency.exponentialRampToValueAtTime(to, at + length * 0.5);
  const g = gainNode(o, 0);
  g.gain.setValueAtTime(volume, at);
  g.gain.exponentialRampToValueAtTime(0.0008, at + length);
  s.connect(g);
  s.start(at);
  s.stop(at + length + 0.02);
};

// Darbouka : « doum » grave, « tak » sec.
const doum = (o: Out, at: number, volume = 0.7) => { tone(o, at, 150, 72, 0.34, volume); noise(o, at, 0.03, 'lowpass', 900, 400, volume * 0.4); };
const tak = (o: Out, at: number, volume = 0.5) => { noise(o, at, 0.07, 'bandpass', 3200, 2200, volume); tone(o, at, 620, 480, 0.06, volume * 0.35); };

// --- Vraies cartes -----------------------------------------------------------

const files = import.meta.glob<string>('../assets/sounds/*.mp3', { query: '?inline', import: 'default', eager: true });
type Recording = 'slide' | 'place' | 'gather';
const recordings: Record<Recording, AudioBuffer[]> = { slide: [], place: [], gather: [] };
let loading: Promise<unknown> | null = null;

/** Décode les enregistrements et les met tous au même volume, sans silence au début. */
export const loadRecordings = (ctx: BaseAudioContext) => loading ??= Promise.all(Object.entries(files).map(async ([path, url]) => {
  const bytes = Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), c => c.charCodeAt(0));
  const decoded = await ctx.decodeAudioData(bytes.buffer);
  const data = decoded.getChannelData(0);
  const peak = data.reduce((m, v) => Math.max(m, Math.abs(v)), 0.001);
  const first = data.findIndex(v => Math.abs(v) > peak * 0.02);
  const kept = data.subarray(Math.max(0, first - 40));
  const buffer = ctx.createBuffer(1, kept.length, decoded.sampleRate);
  buffer.getChannelData(0).set(kept.map(v => v * 0.9 / peak));
  recordings[/(slide|place|gather)\d/.exec(path)![1] as Recording].push(buffer);
}).map(p => p.catch(() => {})));

const lastTake: Partial<Record<Recording, number>> = {};
/** Jamais deux fois de suite le même enregistrement, et une hauteur qui varie un peu. */
const card = (o: Out, kind: Recording, at: number, volume: number) => {
  const takes = recordings[kind];
  if (!takes.length) return;
  let i = Math.floor(Math.random() * takes.length);
  if (i === lastTake[kind]) i = (i + 1) % takes.length;
  lastTake[kind] = i;
  const s = o.ctx.createBufferSource();
  s.buffer = takes[i];
  s.playbackRate.value = 0.95 + Math.random() * 0.1;
  s.connect(gainNode(o, volume * (0.9 + Math.random() * 0.2)));
  s.start(at);
};

const SCORES: Record<Sound, (o: Out, t: number) => void> = {
  deal: (o, t) => card(o, 'slide', t, 0.6),
  place: (o, t) => card(o, 'place', t, 0.75),
  take: (o, t) => { card(o, 'place', t, 0.7); card(o, 'gather', t + 0.14, 0.5); },
  ronda: (o, t) => { oud(o, N.A3, t, 0.45); oud(o, N.D4, t + 0.13, 0.5); oud(o, N.Fs4, t + 0.26, 0.55); },
  tringa: (o, t) => { doum(o, t); [N.D4, N.Fs4, N.A4, N.D5].forEach((f, i) => oud(o, f, t + i * 0.12, 0.5)); tak(o, t + 0.36); tak(o, t + 0.48); },
  bouahed: (o, t) => { doum(o, t); tak(o, t + 0.17); oud(o, N.A4, t + 0.17, 0.5); },
  missa: (o, t) => { noise(o, t, 0.35, 'bandpass', 700, 3600, 0.22, 0.14); [N.A4, N.G4, N.Fs4, N.D4].forEach((f, i) => oud(o, f, t + 0.1 + i * 0.1, 0.45)); },
  zouje: (o, t) => { doum(o, t); tak(o, t + 0.15); doum(o, t + 0.3); [N.D4, N.G4, N.A4, N.D5].forEach((f, i) => oud(o, f, t + 0.05 + i * 0.13, 0.5)); tak(o, t + 0.5); },
  bkhamsa: (o, t) => { [0, 0.24].forEach(d => doum(o, t + d)); [0.12, 0.36, 0.48].forEach(d => tak(o, t + d)); [N.A4, N.Bb4, N.A4, N.D5].forEach((f, i) => oud(o, f, t + i * 0.12, 0.5)); },
  baachra: (o, t) => { [0, 0.24, 0.72].forEach(d => doum(o, t + d, 0.8)); [0.12, 0.36, 0.48, 0.6, 0.84].forEach(d => tak(o, t + d)); [N.D4, N.Fs4, N.A4, N.Bb4, N.A4, N.C5, N.D5].forEach((f, i) => oud(o, f, t + i * 0.12, 0.5)); },
  turn: (o, t) => { oud(o, N.D4, t, 0.34); oud(o, N.A4, t + 0.1, 0.34); },
  tick: (o, t) => tak(o, t, 0.9),
  round: (o, t) => { [N.A4, N.G4, N.Fs4, N.Eb4, N.D4].forEach((f, i) => oud(o, f, t + i * 0.14, 0.42)); doum(o, t + 0.56, 0.5); },
  win: (o, t) => {
    const tune: [number, number][] = [[N.D4, 0], [N.Fs4, 0.18], [N.G4, 0.36], [N.A4, 0.54], [N.Bb4, 0.81], [N.A4, 0.99], [N.G4, 1.17], [N.A4, 1.35], [N.C5, 1.62], [N.D5, 1.8]];
    tune.forEach(([f, d]) => oud(o, f, t + d, 0.5));
    oud(o, N.D3, t, 0.45); oud(o, N.A2, t + 0.72, 0.4); oud(o, N.D3, t + 1.8, 0.5); oud(o, N.A3, t + 1.83, 0.4);
    [0, 0.72, 1.44, 1.8].forEach(d => doum(o, t + d, 0.6));
    [0.27, 0.45, 0.99, 1.17, 1.62, 1.98].forEach(d => tak(o, t + d, 0.38));
  },
  lose: (o, t) => { [N.A4, N.G4, N.Eb4, N.D4].forEach((f, i) => oud(o, f, t + i * 0.26, 0.38)); oud(o, N.D3, t + 0.8, 0.4); },
};

/** Prépare la sortie : un volume général et un limiteur, pour que rien ne sature. */
export const output = (ctx: BaseAudioContext): Out => {
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -14;
  limiter.ratio.value = 6;
  limiter.connect(ctx.destination);
  return { ctx, to: gainNode({ ctx, to: limiter }, 1.1) };
};
export const schedule = (sound: Sound, out: Out, at: number) => SCORES[sound](out, at);
export const SOUNDS = Object.keys(SCORES) as Sound[];

// --- Lecture dans le jeu -----------------------------------------------------

let live: Out | null = null;
let enabled = loadPreference('sound') !== 'off';
export const isSoundOn = () => enabled;
export const setSoundOn = (on: boolean) => {
  enabled = on;
  savePreference('sound', on ? 'on' : 'off');
  if (on) { unlock(); play('ronda'); }
};

/** Les téléphones n'autorisent le son qu'après un premier appui. */
const unlock = () => {
  if (!enabled || typeof AudioContext === 'undefined') return;
  try {
    live ??= output(new AudioContext());
    const ctx = live.ctx as AudioContext;
    loadRecordings(ctx);
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  } catch { live = null; }
};
if (typeof window !== 'undefined') ['pointerdown', 'pointerup', 'keydown'].forEach(e => window.addEventListener(e, unlock, { passive: true }));

export const play = (sound: Sound, delay = 0) => {
  if (!enabled || !live || document.hidden) return;
  const ctx = live.ctx as AudioContext;
  if (ctx.state === 'closed') return;
  // Juste après le premier appui, le moteur audio est encore en train de démarrer.
  if (ctx.state !== 'running') { ctx.resume().then(() => SCORES[sound](live!, ctx.currentTime + delay + 0.02)).catch(() => {}); return; }
  SCORES[sound](live, ctx.currentTime + delay + 0.01);
};
