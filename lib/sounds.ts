type ClickType = 'plus' | 'minus';

export function playExplosionSound() {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  // 고주파 짧은 crack — 순간 임팩트 "팍"
  const crack = ctx.createOscillator();
  crack.type = 'sawtooth';
  crack.frequency.setValueAtTime(900, now);
  crack.frequency.exponentialRampToValueAtTime(80, now + 0.1);

  const crackGain = ctx.createGain();
  crackGain.gain.setValueAtTime(0.7, now);
  crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

  crack.connect(crackGain);
  crackGain.connect(ctx.destination);
  crack.start(now);
  crack.stop(now + 0.1);

  // 저음 폭발 충격파 — "퍼어어어엉" 바디감 (2.5s)
  const boom = ctx.createOscillator();
  boom.type = 'sine';
  boom.frequency.setValueAtTime(110, now);
  boom.frequency.exponentialRampToValueAtTime(18, now + 2.5);

  const boomGain = ctx.createGain();
  boomGain.gain.setValueAtTime(1.4, now);
  boomGain.gain.setValueAtTime(1.4, now + 0.05);
  boomGain.gain.exponentialRampToValueAtTime(0.3, now + 0.8);
  boomGain.gain.exponentialRampToValueAtTime(0.001, now + 2.5);

  boom.connect(boomGain);
  boomGain.connect(ctx.destination);
  boom.start(now);
  boom.stop(now + 2.5);

  // 서브 럼블 — 저음이 계속 울리는 느낌
  const rumble = ctx.createOscillator();
  rumble.type = 'sine';
  rumble.frequency.setValueAtTime(55, now + 0.1);
  rumble.frequency.exponentialRampToValueAtTime(22, now + 2.5);

  const rumbleGain = ctx.createGain();
  rumbleGain.gain.setValueAtTime(0, now);
  rumbleGain.gain.linearRampToValueAtTime(0.6, now + 0.15);
  rumbleGain.gain.exponentialRampToValueAtTime(0.001, now + 2.5);

  rumble.connect(rumbleGain);
  rumbleGain.connect(ctx.destination);
  rumble.start(now);
  rumble.stop(now + 2.5);

  // 노이즈 크래시 — 파편 튀는 느낌 (길게)
  const bufSize = Math.floor(ctx.sampleRate * 1.2);
  const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;

  const noise = ctx.createBufferSource();
  noise.buffer = buf;

  const noiseFilter = ctx.createBiquadFilter();
  noiseFilter.type = 'bandpass';
  noiseFilter.frequency.setValueAtTime(2000, now);
  noiseFilter.frequency.exponentialRampToValueAtTime(200, now + 1.2);
  noiseFilter.Q.setValueAtTime(0.8, now);

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.9, now);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);

  noise.connect(noiseFilter);
  noiseFilter.connect(noiseGain);
  noiseGain.connect(ctx.destination);
  noise.start(now);
  noise.stop(now + 1.2);
}

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  if (!audioCtx || audioCtx.state === 'closed') {
    audioCtx = new AC();
  }
  return audioCtx;
}

// 캐릭터 목소리 — 묶음(직전 누름에서 BURST_MS 안에 이어 누름)의 첫 누름만. 이어지는 누름은 아래 기존 효과음
const BURST_MS = 1200;
const VOICE_GAIN = 0.5;
const VOICE_COUNT: Record<string, number> = { usagi: 11, kuri: 7 }; // 방향당 파일 수 (up-NN / down-NN)
const voiceBuf = new Map<string, AudioBuffer>();
const voiceLoading = new Set<string>();
const lastIdx: Record<string, number> = {};
let lastPress = 0;
let voiceGain: GainNode | null = null;

export function preloadVoices(theme: string) {
  const n = VOICE_COUNT[theme];
  const ctx = n ? getAudioContext() : null;
  if (!ctx) return;
  for (const dir of ['up', 'down']) {
    for (let i = 1; i <= n; i++) {
      const url = `/sounds/${theme}/${dir}-${String(i).padStart(2, '0')}.mp3`;
      if (voiceBuf.has(url) || voiceLoading.has(url)) continue;
      voiceLoading.add(url);
      fetch(url)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject()))
        .then((a) => ctx.decodeAudioData(a))
        .then((b) => voiceBuf.set(url, b))
        .catch(() => {})
        .finally(() => voiceLoading.delete(url));
    }
  }
}

function playVoice(ctx: AudioContext, theme: string, dir: string): boolean {
  const n = VOICE_COUNT[theme];
  if (!n) return false;
  const key = theme + dir;
  const ready: number[] = [];
  for (let i = 1; i <= n; i++) if (voiceBuf.has(`/sounds/${theme}/${dir}-${String(i).padStart(2, '0')}.mp3`)) ready.push(i);
  if (!ready.length) return false;
  const pool = ready.length > 1 ? ready.filter((i) => i !== lastIdx[key]) : ready;
  const idx = pool[Math.floor(Math.random() * pool.length)];
  lastIdx[key] = idx;
  const src = ctx.createBufferSource();
  src.buffer = voiceBuf.get(`/sounds/${theme}/${dir}-${String(idx).padStart(2, '0')}.mp3`)!;
  const g = ctx.createGain();
  g.gain.value = VOICE_GAIN;
  src.connect(g);
  g.connect(ctx.destination);
  src.start();
  voiceGain = g;
  return true;
}

function fadeVoice(ctx: AudioContext) {
  if (!voiceGain) return;
  const t = ctx.currentTime;
  voiceGain.gain.setValueAtTime(voiceGain.gain.value, t);
  voiceGain.gain.linearRampToValueAtTime(0, t + 0.08);
  voiceGain = null;
}

export function playClickSound(type: ClickType, theme = 'default') {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});

  const t0 = performance.now();
  const first = t0 - lastPress > BURST_MS;
  lastPress = t0;
  try {
    fadeVoice(ctx); // 앞 목소리가 아직 나오면 줄여 끊는다 — 새 묶음이 1.2초 뒤에 와도 1.5초짜리 목소리와 겹치지 않게
    if (first) {
      preloadVoices(theme);
      if (playVoice(ctx, theme, type === 'plus' ? 'up' : 'down')) return;
    }
  } catch { /* 목소리가 안 나도 기존 효과음으로 */ }

  const now = ctx.currentTime;
  const isPlus = type === 'plus';

  // 메인 톤 — 사인파로 말랑한 소리
  const osc = ctx.createOscillator();
  osc.type = 'sine';

  if (isPlus) {
    // + : 올라가는 "삐↑" — 동전 먹는 느낌
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(1040, now + 0.12);
  } else {
    // - : 내려가는 "뿌↓" — 말랑한 팝
    osc.frequency.setValueAtTime(740, now);
    osc.frequency.exponentialRampToValueAtTime(370, now + 0.12);
  }

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.28, now);
  gain.gain.linearRampToValueAtTime(0.28, now + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

  // 하모닉 — 귀여운 배음 추가
  const osc2 = ctx.createOscillator();
  osc2.type = 'sine';
  if (isPlus) {
    osc2.frequency.setValueAtTime(1040, now);
    osc2.frequency.exponentialRampToValueAtTime(2080, now + 0.12);
  } else {
    osc2.frequency.setValueAtTime(1480, now);
    osc2.frequency.exponentialRampToValueAtTime(740, now + 0.12);
  }

  const gain2 = ctx.createGain();
  gain2.gain.setValueAtTime(0.08, now);
  gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc2.connect(gain2);
  gain2.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + 0.15);
  osc2.start(now);
  osc2.stop(now + 0.1);
}
