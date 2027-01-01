// Reliable Web Audio API synthesized feedback sounds (zero external assets)
// Properly awaits AudioContext.resume() before scheduling notes so autoplay-suspended
// contexts actually play audibly on the very first user tap.

let audioCtx: AudioContext | null = null;
let unlockBound = false;

function getOrCreateContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!audioCtx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        audioCtx = new AudioCtx();
      }
    }
    if (!unlockBound && audioCtx) {
      unlockBound = true;
      const unlock = () => {
        if (audioCtx && audioCtx.state === 'suspended') {
          audioCtx.resume().catch(() => {});
        }
      };
      window.addEventListener('pointerdown', unlock, { passive: true });
      window.addEventListener('keydown', unlock, { passive: true });
    }
    return audioCtx;
  } catch {
    return null;
  }
}

function runWithAudio(enabled: boolean, schedule: (ctx: AudioContext, now: number) => void): void {
  if (!enabled) return;
  const ctx = getOrCreateContext();
  if (!ctx) return;

  const invoke = () => {
    try {
      schedule(ctx, ctx.currentTime + 0.005);
    } catch {
      // Ignore transient browser audio restrictions
    }
  };

  if (ctx.state === 'suspended') {
    ctx
      .resume()
      .then(invoke)
      .catch(() => {});
  } else {
    invoke();
  }
}

export function playSoftTick(enabled: boolean): void {
  runWithAudio(enabled, (ctx, now) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(580, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.055);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.085);
  });
}

export function playMoveChime(enabled: boolean): void {
  runWithAudio(enabled, (ctx, now) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.11);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  });
}

export function playCompleteChime(enabled: boolean): void {
  runWithAudio(enabled, (ctx, now) => {
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 - E5 - G5 - C6 warm uplifting chord
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.07;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0005, start);
      gain.gain.linearRampToValueAtTime(0.15, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.48);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.52);
    });
  });
}

export function playAchievementFanfare(enabled: boolean): void {
  runWithAudio(enabled, (ctx, now) => {
    const notes = [523.25, 659.25, 783.99, 987.77, 1046.5];
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === notes.length - 1 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0005, start);
      gain.gain.linearRampToValueAtTime(0.18, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + (idx === notes.length - 1 ? 0.85 : 0.42));
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.9);
    });
  });
}

export function playFocusBell(enabled: boolean): void {
  runWithAudio(enabled, (ctx, now) => {
    [440, 880, 1318.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      const amp = idx === 0 ? 0.22 : idx === 1 ? 0.09 : 0.04;
      gain.gain.setValueAtTime(amp, now);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 1.5 - idx * 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 1.55);
    });
  });
}
