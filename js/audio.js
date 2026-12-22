import { JUKEBOX_TRACKS } from './config.js';

export function createAudioEngine() {
  let ctx = null;
  let masterGain = null;
  let jukeboxGain = null;
  let sfxGain = null;

  let currentTrack = 0; // 0: Kadife Caz, 1: Gece Synth, 2: Nostalji Plak, 3: Sessiz
  let stepIdx = 0;
  let jukeboxInterval = null;
  let targetJukeboxVol = 0.22;

  function ensureContext() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      masterGain = ctx.createGain();
      masterGain.gain.value = 0.85;
      masterGain.connect(ctx.destination);

      sfxGain = ctx.createGain();
      sfxGain.gain.value = 0.7;
      sfxGain.connect(masterGain);

      jukeboxGain = ctx.createGain();
      jukeboxGain.gain.value = 0.16;
      jukeboxGain.connect(masterGain);
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playTone(freq, dur, type = 'sine', vol = 0.2, target = null, slideTo = null) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(target || sfxGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function playNoise(dur, vol = 0.15, filterFreq = 1200, filterType = 'bandpass') {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = filterFreq;

    const g = c.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(sfxGain);
    src.start(now);
  }

  // =========================================================================
  // COZY PROCEDURAL SFX
  // =========================================================================
  function playFootstep() {
    playNoise(0.06, 0.045, 360 + Math.random() * 140, 'lowpass');
  }

  function playSit() {
    playTone(135, 0.16, 'triangle', 0.18, null, 72);
    playNoise(0.11, 0.07, 450, 'lowpass');
  }

  function playDoor() {
    playNoise(0.24, 0.09, 620, 'bandpass');
    playTone(210, 0.18, 'sine', 0.06, null, 155);
  }

  function playCurtain() {
    playNoise(0.65, 0.09, 320, 'lowpass');
  }

  function playPopcornThrow() {
    playTone(320, 0.09, 'sine', 0.14, null, 580);
  }

  function playPopcornEat() {
    for (let i = 0; i < 3; i++) {
      setTimeout(() => playNoise(0.05, 0.14, 1800 + Math.random() * 1400, 'highpass'), i * 70);
    }
  }

  function playPopcornHit() {
    playTone(460, 0.11, 'triangle', 0.22, null, 240);
  }

  function playBasketSwish() {
    playTone(523, 0.12, 'triangle', 0.2);
    setTimeout(() => playTone(659, 0.12, 'triangle', 0.22), 85);
    setTimeout(() => playTone(784, 0.22, 'triangle', 0.26), 170);
  }

  function playTomatoSplat() {
    playNoise(0.22, 0.25, 720, 'bandpass');
    playTone(180, 0.18, 'sawtooth', 0.12, null, 65);
  }

  function playApplause() {
    for (let i = 0; i < 7; i++) {
      setTimeout(() => playNoise(0.08, 0.14 + Math.random() * 0.06, 1300 + Math.random() * 600, 'bandpass'), i * 115 + Math.random() * 35);
    }
  }

  function playLaugh() {
    [420, 480, 400, 450].forEach((f, i) => {
      setTimeout(() => playTone(f, 0.09, 'triangle', 0.14, null, f * 0.82), i * 110);
    });
  }

  function playShhh() {
    playNoise(0.45, 0.15, 3200, 'bandpass');
  }

  function playArcadeBlip(freq = 520, dur = 0.07) {
    playTone(freq, dur, 'square', 0.12);
  }

  function playJump() {
    playTone(190, 0.14, 'triangle', 0.14, null, 390);
  }

  function playCardThrow() {
    playNoise(0.08, 0.16, 2200, 'bandpass');
    playTone(280, 0.06, 'sine', 0.06, null, 190);
  }

  function playUnoCall() {
    playTone(587, 0.12, 'triangle', 0.22);
    setTimeout(() => playTone(880, 0.22, 'triangle', 0.24), 100);
  }

  function playCardWin() {
    [523, 659, 784, 1046].forEach((f, i) => {
      setTimeout(() => playTone(f, 0.22, 'triangle', 0.22), i * 110);
    });
  }

  // =========================================================================
  // 4-TRACK RETRO JUKEBOX SYNTHESIZER
  // =========================================================================
  const chordsTrack0 = [
    [261.6, 329.6, 392.0, 493.9], // Cmaj7
    [220.0, 261.6, 329.6, 392.0], // Am7
    [293.7, 349.2, 440.0, 523.3], // Dm7
    [196.0, 246.9, 293.7, 349.2], // G7
  ];
  const chordsTrack1 = [
    [220.0, 261.6, 329.6], // Am
    [174.6, 220.0, 261.6], // F
    [261.6, 329.6, 392.0], // C
    [196.0, 246.9, 293.7], // G
  ];
  const chordsTrack2 = [
    [233.1, 293.7, 349.2, 440.0], // Bbmaj7
    [196.0, 233.1, 293.7, 349.2], // Gm7
    [261.6, 311.1, 392.0, 466.2], // Cm7
    [174.6, 220.0, 261.6, 311.1], // F7
  ];

  function jukeboxStep() {
    if (!ctx || ctx.state !== 'running' || currentTrack === 3) return;
    if (jukeboxGain.gain.value < 0.005) return;

    const bar = Math.floor(stepIdx / 4) % 4;
    const beat = stepIdx % 4;

    if (currentTrack === 0) {
      // Kadife Caz (warm rhodes chord on beat 0 & gentle walking bass)
      const chord = chordsTrack0[bar];
      if (beat === 0) {
        chord.forEach((f) => playTone(f, 1.3, 'triangle', 0.075, jukeboxGain));
      }
      const bass = chord[beat % chord.length] * 0.5;
      playTone(bass, 0.35, 'sine', 0.14, jukeboxGain);
      if (beat === 2 && Math.random() < 0.65) {
        playTone(chord[3] * 1.5, 0.35, 'sine', 0.05, jukeboxGain);
      }
    } else if (currentTrack === 1) {
      // Gece Sineması Synth (arpeggio + warm pad)
      const chord = chordsTrack1[bar];
      if (beat === 0) {
        chord.forEach((f) => playTone(f * 0.5, 1.5, 'sawtooth', 0.03, jukeboxGain));
      }
      playTone(chord[beat % chord.length] * 2, 0.24, 'triangle', 0.07, jukeboxGain);
    } else if (currentTrack === 2) {
      // Nostalji Plak (slow waltz chords)
      const chord = chordsTrack2[bar];
      if (beat === 0) {
        playTone(chord[0] * 0.5, 0.7, 'sine', 0.15, jukeboxGain);
      } else if (beat === 1 || beat === 3) {
        chord.slice(1).forEach((f) => playTone(f, 0.55, 'sine', 0.06, jukeboxGain));
      }
    }
    stepIdx++;
  }

  function startJukeboxLoop() {
    if (jukeboxInterval) clearInterval(jukeboxInterval);
    const meta = JUKEBOX_TRACKS[currentTrack];
    if (!meta || meta.bpm === 0) return;
    const ms = Math.round((60 / meta.bpm) * 1000 * 0.5);
    jukeboxInterval = setInterval(jukeboxStep, ms);
  }

  function setJukeboxTrack(trackIndex) {
    currentTrack = ((trackIndex % JUKEBOX_TRACKS.length) + JUKEBOX_TRACKS.length) % JUKEBOX_TRACKS.length;
    stepIdx = 0;
    ensureContext();
    startJukeboxLoop();
    return JUKEBOX_TRACKS[currentTrack];
  }

  function updateSpatial(playerX, isMoviePlaying) {
    if (!jukeboxGain || !ctx) return;
    if (isMoviePlaying || currentTrack === 3) {
      targetJukeboxVol = 0.0;
    } else if (playerX < -9.2) {
      // Inside Left Büfe & Atari room — cozy & clear!
      targetJukeboxVol = 0.24;
    } else if (playerX > 9.2) {
      // Inside Right UNO Lounge — soft ambient lounge music
      targetJukeboxVol = 0.07;
    } else {
      // Inside Salon 04 with no movie — softly muffled
      targetJukeboxVol = 0.05;
    }
    const now = ctx.currentTime;
    jukeboxGain.gain.setTargetAtTime(targetJukeboxVol, now, 0.35);
  }

  return {
    ensureContext,
    playFootstep,
    playSit,
    playDoor,
    playCurtain,
    playPopcornThrow,
    playPopcornEat,
    playPopcornHit,
    playBasketSwish,
    playTomatoSplat,
    playApplause,
    playLaugh,
    playShhh,
    playArcadeBlip,
    playJump,
    playCardThrow,
    playUnoCall,
    playCardWin,
    setJukeboxTrack,
    getJukeboxTrack: () => JUKEBOX_TRACKS[currentTrack],
    isJukeboxActive: () => currentTrack !== 3,
    updateSpatial,
  };
}
