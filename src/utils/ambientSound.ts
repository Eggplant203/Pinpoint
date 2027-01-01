export type AmbientSoundId =
  | 'off'
  | 'rain'
  | 'storm'
  | 'brown'
  | 'ocean'
  | 'forest'
  | 'fireplace'
  | 'cafe'
  | 'night'
  | 'zen'
  | 'alpha';

export interface AmbientSoundOption {
  id: AmbientSoundId;
  label: string;
  hint: string;
}

export const AMBIENT_SOUND_OPTIONS: AmbientSoundOption[] = [
  { id: 'off', label: 'Tắt âm', hint: 'Im lặng hoàn toàn' },
  { id: 'rain', label: 'Mưa nhẹ', hint: 'Tiếng mưa rơi êm đều' },
  { id: 'storm', label: 'Mưa rào', hint: 'Mưa lớn kèm sấm xa' },
  { id: 'brown', label: 'Tiếng ồn nâu', hint: 'Trầm ấm, chặn tạp âm tốt' },
  { id: 'ocean', label: 'Sóng biển', hint: 'Nhịp sóng vỗ bờ thư giãn' },
  { id: 'forest', label: 'Rừng gió', hint: 'Gió luồn qua tán lá dịu mát' },
  { id: 'fireplace', label: 'Lò sưởi', hint: 'Tiếng củi tí tách ấm áp' },
  { id: 'cafe', label: 'Quán cà phê', hint: 'Âm nền quán quen trầm lắng' },
  { id: 'night', label: 'Đêm yên tĩnh', hint: 'Không gian đêm sâu thanh bình' },
  { id: 'zen', label: 'Giai điệu êm', hint: 'Hợp âm thiền dịu nhẹ' },
  { id: 'alpha', label: 'Sóng Alpha', hint: 'Nhịp 10Hz hỗ trợ tập trung sâu' },
];

export type CustomAudioKind = 'youtube' | 'audio';

export interface ParsedCustomAudio {
  kind: CustomAudioKind;
  src: string;
  displayLabel: string;
}

const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const DIRECT_AUDIO_EXT_RE = /\.(mp3|m4a|ogg|oga|opus|wav|aac|flac|webm)(\?.*)?$/i;

/**
 * Safely parses a user-provided custom audio/music link.
 * Accepts:
 * - YouTube watch / live / youtu.be / embed links (converted to strict youtube-nocookie embed URL)
 * - Direct https:// audio stream URLs (.mp3, .ogg, .wav, .m4a, .aac, etc.)
 */
export function parseCustomAudioLink(raw: string):
  | { ok: true; data: ParsedCustomAudio }
  | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: 'Hãy dán đường link nhạc Lofi hoặc luồng âm thanh.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'Đường link chưa hợp lệ. Hãy bắt đầu bằng https://.' };
  }

  if (parsed.protocol !== 'https:') {
    return { ok: false, error: 'Chỉ hỗ trợ đường link an toàn bắt đầu bằng https://.' };
  }

  const host = parsed.hostname.replace(/^www\./, '').replace(/^m\./, '').toLowerCase();

  // Check YouTube links (watch, live, shorts, embed, youtu.be)
  if (host === 'youtube.com' || host === 'youtube-nocookie.com' || host === 'music.youtube.com') {
    let videoId = parsed.searchParams.get('v') ?? '';
    if (!videoId) {
      const liveMatch = parsed.pathname.match(/^\/live\/([A-Za-z0-9_-]{11})/);
      const embedMatch = parsed.pathname.match(/^\/embed\/([A-Za-z0-9_-]{11})/);
      const shortsMatch = parsed.pathname.match(/^\/shorts\/([A-Za-z0-9_-]{11})/);
      videoId = liveMatch?.[1] || embedMatch?.[1] || shortsMatch?.[1] || '';
    }
    if (!YOUTUBE_ID_RE.test(videoId)) {
      return {
        ok: false,
        error: 'Không tìm thấy mã video YouTube. Hãy dùng link video hoặc livestream cụ thể.',
      };
    }
    return {
      ok: true,
      data: {
        kind: 'youtube',
        src: `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0&modestbranding=1`,
        displayLabel: `YouTube (${videoId})`,
      },
    };
  }

  if (host === 'youtu.be') {
    const videoId = parsed.pathname.replace(/^\//, '').split('/')[0] ?? '';
    if (!YOUTUBE_ID_RE.test(videoId)) {
      return { ok: false, error: 'Link rút gọn youtu.be không đúng định dạng.' };
    }
    return {
      ok: true,
      data: {
        kind: 'youtube',
        src: `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0&modestbranding=1`,
        displayLabel: `YouTube (${videoId})`,
      },
    };
  }

  // Otherwise check direct audio stream / file link
  if (DIRECT_AUDIO_EXT_RE.test(parsed.pathname + parsed.search) || parsed.pathname.toLowerCase().includes('stream')) {
    const cleanHost = host.length > 26 ? `${host.slice(0, 26)}…` : host;
    return {
      ok: true,
      data: {
        kind: 'audio',
        src: parsed.toString(),
        displayLabel: cleanHost,
      },
    };
  }

  return {
    ok: false,
    error: 'Hãy dán link YouTube (video/Lofi live) hoặc link tệp/luồng nhạc trực tiếp (.mp3, .ogg, .wav).',
  };
}

class AmbientSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeNodes: AudioNode[] = [];
  private activeTimers: number[] = [];
  private currentId: AmbientSoundId = 'off';
  private volume = 0.45;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.masterGain) {
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0;
      this.masterGain.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  private createNoiseBuffer(
    ctx: AudioContext,
    type: 'pink' | 'brown' | 'white' | 'crackle'
  ): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 4;
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    if (type === 'white') {
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * 0.25;
      }
    } else if (type === 'pink') {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
        b6 = white * 0.115926;
      }
    } else if (type === 'crackle') {
      // Sparse soft pops for fireplace crackle
      for (let i = 0; i < length; i++) {
        if (Math.random() < 0.00055) {
          const amp = (Math.random() * 0.55 + 0.18) * (Math.random() > 0.5 ? 1 : -1);
          const burst = Math.floor(Math.random() * 48) + 8;
          for (let j = 0; j < burst && i + j < length; j++) {
            data[i + j] = amp * Math.exp(-j / (burst * 0.3));
          }
          i += burst;
        }
      }
    } else {
      let lastOut = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = data[i];
        data[i] *= 1.8;
      }
    }
    return buffer;
  }

  private clearActiveNodes(): void {
    this.activeTimers.forEach((t) => window.clearInterval(t));
    this.activeTimers = [];
    this.activeNodes.forEach((node) => {
      try {
        if ('stop' in node && typeof (node as OscillatorNode).stop === 'function') {
          (node as OscillatorNode).stop();
        }
        node.disconnect();
      } catch {
        // Ignore already stopped nodes
      }
    });
    this.activeNodes = [];
  }

  public start(id: AmbientSoundId, volume?: number): void {
    if (volume !== undefined) this.volume = Math.max(0, Math.min(1, volume));
    if (id === 'off') {
      this.stop();
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    this.clearActiveNodes();
    this.currentId = id;
    const now = ctx.currentTime;

    if (id === 'rain') {
      const src = ctx.createBufferSource();
      src.buffer = this.createNoiseBuffer(ctx, 'pink');
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1400;
      filter.Q.value = 0.55;

      const highCut = ctx.createBiquadFilter();
      highCut.type = 'lowpass';
      highCut.frequency.value = 3200;

      src.connect(filter);
      filter.connect(highCut);
      highCut.connect(this.masterGain);
      src.start();
      this.activeNodes.push(src, filter, highCut);
    } else if (id === 'storm') {
      // Rich heavy rain + deep rolling thunder bed
      const rain = ctx.createBufferSource();
      rain.buffer = this.createNoiseBuffer(ctx, 'pink');
      rain.loop = true;
      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'lowpass';
      rainFilter.frequency.value = 2400;
      const rainGain = ctx.createGain();
      rainGain.gain.value = 0.95;
      rain.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(this.masterGain);
      rain.start();

      const rumble = ctx.createBufferSource();
      rumble.buffer = this.createNoiseBuffer(ctx, 'brown');
      rumble.loop = true;
      const rumbleFilter = ctx.createBiquadFilter();
      rumbleFilter.type = 'lowpass';
      rumbleFilter.frequency.value = 140;
      const rumbleGain = ctx.createGain();
      rumbleGain.gain.value = 0.65;

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.06;
      const lfoAmt = ctx.createGain();
      lfoAmt.gain.value = 0.35;
      lfo.connect(lfoAmt);
      lfoAmt.connect(rumbleGain.gain);
      lfo.start();

      rumble.connect(rumbleFilter);
      rumbleFilter.connect(rumbleGain);
      rumbleGain.connect(this.masterGain);
      rumble.start();

      this.activeNodes.push(rain, rainFilter, rainGain, rumble, rumbleFilter, rumbleGain, lfo, lfoAmt);
    } else if (id === 'brown') {
      const src = ctx.createBufferSource();
      src.buffer = this.createNoiseBuffer(ctx, 'brown');
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 360;

      src.connect(filter);
      filter.connect(this.masterGain);
      src.start();
      this.activeNodes.push(src, filter);
    } else if (id === 'ocean') {
      const src = ctx.createBufferSource();
      src.buffer = this.createNoiseBuffer(ctx, 'brown');
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 520;

      const waveGain = ctx.createGain();
      waveGain.gain.value = 0.55;

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.11;
      const lfoDepth = ctx.createGain();
      lfoDepth.gain.value = 0.35;
      lfo.connect(lfoDepth);
      lfoDepth.connect(waveGain.gain);
      lfo.start();

      src.connect(filter);
      filter.connect(waveGain);
      waveGain.connect(this.masterGain);
      src.start();

      this.activeNodes.push(src, filter, waveGain, lfo, lfoDepth);
    } else if (id === 'forest') {
      // Soft sweeping breeze across leaves
      const wind = ctx.createBufferSource();
      wind.buffer = this.createNoiseBuffer(ctx, 'pink');
      wind.loop = true;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 620;
      bp.Q.value = 0.85;

      const sweep = ctx.createOscillator();
      sweep.type = 'sine';
      sweep.frequency.value = 0.08;
      const sweepAmt = ctx.createGain();
      sweepAmt.gain.value = 260;
      sweep.connect(sweepAmt);
      sweepAmt.connect(bp.frequency);
      sweep.start();

      const windGain = ctx.createGain();
      windGain.gain.value = 0.72;
      wind.connect(bp);
      bp.connect(windGain);
      windGain.connect(this.masterGain);
      wind.start();

      // Gentle occasional distant bird note
      const chirpTimer = window.setInterval(() => {
        if (!this.ctx || !this.masterGain || this.currentId !== 'forest') return;
        if (Math.random() > 0.45) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        const t = this.ctx.currentTime;
        const base = 1850 + Math.random() * 550;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(base, t);
        osc.frequency.exponentialRampToValueAtTime(base * 1.18, t + 0.09);
        osc.frequency.exponentialRampToValueAtTime(base * 0.96, t + 0.22);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.018, t + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.3);
      }, 3200);
      this.activeTimers.push(chirpTimer);

      this.activeNodes.push(wind, bp, sweep, sweepAmt, windGain);
    } else if (id === 'fireplace') {
      // Warm hearth hum + sparse crisp crackles
      const hum = ctx.createBufferSource();
      hum.buffer = this.createNoiseBuffer(ctx, 'brown');
      hum.loop = true;
      const humFilter = ctx.createBiquadFilter();
      humFilter.type = 'lowpass';
      humFilter.frequency.value = 210;
      const humGain = ctx.createGain();
      humGain.gain.value = 0.75;
      hum.connect(humFilter);
      humFilter.connect(humGain);
      humGain.connect(this.masterGain);
      hum.start();

      const crackle = ctx.createBufferSource();
      crackle.buffer = this.createNoiseBuffer(ctx, 'crackle');
      crackle.loop = true;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 1100;
      const crkGain = ctx.createGain();
      crkGain.gain.value = 0.65;
      crackle.connect(hp);
      hp.connect(crkGain);
      crkGain.connect(this.masterGain);
      crackle.start();

      this.activeNodes.push(hum, humFilter, humGain, crackle, hp, crkGain);
    } else if (id === 'cafe') {
      // Warm low-mid muffled chatter bed + delicate gentle room air
      const murmur = ctx.createBufferSource();
      murmur.buffer = this.createNoiseBuffer(ctx, 'brown');
      murmur.loop = true;
      const mf = ctx.createBiquadFilter();
      mf.type = 'bandpass';
      mf.frequency.value = 390;
      mf.Q.value = 0.65;
      const mGain = ctx.createGain();
      mGain.gain.value = 0.65;

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.22;
      const lfoDepth = ctx.createGain();
      lfoDepth.gain.value = 0.14;
      lfo.connect(lfoDepth);
      lfoDepth.connect(mGain.gain);
      lfo.start();

      const air = ctx.createBufferSource();
      air.buffer = this.createNoiseBuffer(ctx, 'pink');
      air.loop = true;
      const af = ctx.createBiquadFilter();
      af.type = 'bandpass';
      af.frequency.value = 1100;
      af.Q.value = 0.9;
      const aGain = ctx.createGain();
      aGain.gain.value = 0.3;

      murmur.connect(mf);
      mf.connect(mGain);
      mGain.connect(this.masterGain);
      murmur.start();

      air.connect(af);
      af.connect(aGain);
      aGain.connect(this.masterGain);
      air.start();

      this.activeNodes.push(murmur, mf, mGain, lfo, lfoDepth, air, af, aGain);
    } else if (id === 'night') {
      // Deep peaceful night air + delicate distant cricket pulse
      const nightAir = ctx.createBufferSource();
      nightAir.buffer = this.createNoiseBuffer(ctx, 'brown');
      nightAir.loop = true;
      const nf = ctx.createBiquadFilter();
      nf.type = 'lowpass';
      nf.frequency.value = 260;
      const ng = ctx.createGain();
      ng.gain.value = 0.38;
      nightAir.connect(nf);
      nf.connect(ng);
      ng.connect(this.masterGain);
      nightAir.start();

      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = 3950;
      const cGain = ctx.createGain();
      cGain.gain.value = 0.008;

      const pulse = ctx.createOscillator();
      pulse.type = 'sine';
      pulse.frequency.value = 3.2;
      const pDepth = ctx.createGain();
      pDepth.gain.value = 0.006;
      pulse.connect(pDepth);
      pDepth.connect(cGain.gain);
      pulse.start();

      osc.connect(cGain);
      cGain.connect(this.masterGain);
      osc.start();

      this.activeNodes.push(nightAir, nf, ng, osc, cGain, pulse, pDepth);
    } else if (id === 'zen') {
      // Soft ambient warm chord (C3, G3, B3, E4)
      const freqs = [130.81, 196.0, 246.94, 329.63];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = f;

        const g = ctx.createGain();
        g.gain.value = idx === 0 ? 0.12 : 0.055;

        const lfo = ctx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.value = 0.08 + idx * 0.025;
        const lfoAmt = ctx.createGain();
        lfoAmt.gain.value = idx === 0 ? 0.025 : 0.015;
        lfo.connect(lfoAmt);
        lfoAmt.connect(g.gain);
        lfo.start();

        osc.connect(g);
        g.connect(this.masterGain!);
        osc.start();
        this.activeNodes.push(osc, g, lfo, lfoAmt);
      });
    } else if (id === 'alpha') {
      // Gentle 10Hz Alpha binaural beat (200Hz L / 210Hz R) + soft warm brown air
      const leftOsc = ctx.createOscillator();
      leftOsc.type = 'sine';
      leftOsc.frequency.value = 200;
      const leftPan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      if (leftPan) leftPan.pan.value = -0.8;

      const rightOsc = ctx.createOscillator();
      rightOsc.type = 'sine';
      rightOsc.frequency.value = 210;
      const rightPan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      if (rightPan) rightPan.pan.value = 0.8;

      const toneGain = ctx.createGain();
      toneGain.gain.value = 0.095;

      if (leftPan && rightPan) {
        leftOsc.connect(leftPan);
        leftPan.connect(toneGain);
        rightOsc.connect(rightPan);
        rightPan.connect(toneGain);
        this.activeNodes.push(leftPan, rightPan);
      } else {
        leftOsc.connect(toneGain);
        rightOsc.connect(toneGain);
      }
      toneGain.connect(this.masterGain);
      leftOsc.start();
      rightOsc.start();

      const cushion = ctx.createBufferSource();
      cushion.buffer = this.createNoiseBuffer(ctx, 'brown');
      cushion.loop = true;
      const cf = ctx.createBiquadFilter();
      cf.type = 'lowpass';
      cf.frequency.value = 280;
      const cg = ctx.createGain();
      cg.gain.value = 0.25;
      cushion.connect(cf);
      cf.connect(cg);
      cg.connect(this.masterGain);
      cushion.start();

      this.activeNodes.push(leftOsc, rightOsc, toneGain, cushion, cf, cg);
    }

    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
    this.masterGain.gain.linearRampToValueAtTime(this.volume * 0.5, now + 0.55);
  }

  public setVolume(next: number): void {
    this.volume = Math.max(0, Math.min(1, next));
    if (!this.ctx || !this.masterGain || this.currentId === 'off') return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.linearRampToValueAtTime(this.volume * 0.5, now + 0.12);
  }

  public stop(): void {
    this.currentId = 'off';
    if (!this.ctx || !this.masterGain) {
      this.clearActiveNodes();
      return;
    }
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
    this.masterGain.gain.linearRampToValueAtTime(0, now + 0.3);
    window.setTimeout(() => {
      if (this.currentId === 'off') this.clearActiveNodes();
    }, 360);
  }
}

export const ambientEngine = new AmbientSoundEngine();
