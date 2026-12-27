import { VLC_EQ_BANDS } from './vlcData';

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function dbToLinear(db: number): number {
  return Math.pow(10, db / 20);
}

type AudioContextCtor = typeof AudioContext;

function getAudioContextConstructor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

export class VlcAudioEngine {
  private ctx: AudioContext | null = null;
  private videoEl: HTMLVideoElement | null = null;
  private sourceNode: MediaElementAudioSourceNode | null = null;
  private preampGain: GainNode | null = null;
  private eqFilters: BiquadFilterNode[] = [];
  private masterOverdriveGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private analyserBuffer: Uint8Array<ArrayBuffer> | null = null;

  private isWebAudioActive = false;
  private disposed = false;

  private volumePercent = 100;
  private osMasterMultiplier = 1;
  private muted = false;

  private eqEnabled = false;
  private eqPreampDb = 0;
  private eqBandsDb: number[] = VLC_EQ_BANDS.map(() => 0);

  public attach(videoEl: HTMLVideoElement): void {
    if (this.disposed) return;

    if (this.videoEl === videoEl && (this.isWebAudioActive || this.ctx === null)) {
      this.applyVolumeState();
      this.applyEqualizerState();
      return;
    }

    if (this.videoEl && this.videoEl !== videoEl) {
      this.isWebAudioActive = false;
      this.cleanupGraphOnly();
    }

    this.videoEl = videoEl;

    const AudioCtx = getAudioContextConstructor();
    if (!AudioCtx) {
      this.isWebAudioActive = false;
      this.applyVolumeState();
      return;
    }

    try {
      const ctx = new AudioCtx();
      const source = ctx.createMediaElementSource(videoEl);
      const preamp = ctx.createGain();
      const masterGain = ctx.createGain();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.75;

      const filters: BiquadFilterNode[] = VLC_EQ_BANDS.map((band, index) => {
        const filter = ctx.createBiquadFilter();
        filter.frequency.value = band.frequency;
        filter.gain.value = 0;
        if (index === 0) {
          filter.type = 'lowshelf';
        } else if (index === VLC_EQ_BANDS.length - 1) {
          filter.type = 'highshelf';
        } else {
          filter.type = 'peaking';
          filter.Q.value = 1.4;
        }
        return filter;
      });

      source.connect(preamp);
      let head: AudioNode = preamp;
      for (const filter of filters) {
        head.connect(filter);
        head = filter;
      }
      head.connect(masterGain);
      masterGain.connect(analyser);
      analyser.connect(ctx.destination);

      this.ctx = ctx;
      this.sourceNode = source;
      this.preampGain = preamp;
      this.eqFilters = filters;
      this.masterOverdriveGain = masterGain;
      this.analyser = analyser;
      this.analyserBuffer = new Uint8Array(new ArrayBuffer(analyser.fftSize));
      this.isWebAudioActive = true;

      this.applyEqualizerState();
      this.applyVolumeState();
    } catch {
      this.isWebAudioActive = false;
      this.cleanupGraphOnly();
      this.applyVolumeState();
    }
  }

  public async resume(): Promise<void> {
    if (this.disposed || !this.ctx) return;
    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        // Browser autoplay policy may defer resume until next gesture
      }
    }
  }

  public setVolumePercent(
    percent: number,
    osMasterMultiplier: number,
    muted: boolean,
  ): void {
    this.volumePercent = clamp(Number.isFinite(percent) ? percent : 100, 0, 200);
    this.osMasterMultiplier = clamp(
      Number.isFinite(osMasterMultiplier) ? osMasterMultiplier : 1,
      0,
      1,
    );
    this.muted = Boolean(muted);
    this.applyVolumeState();
  }

  public setEqualizer(
    enabled: boolean,
    preampDb: number,
    bandsDb: number[],
  ): void {
    this.eqEnabled = Boolean(enabled);
    this.eqPreampDb = clamp(Number.isFinite(preampDb) ? preampDb : 0, -12, 12);
    this.eqBandsDb = VLC_EQ_BANDS.map((_, index) => {
      const raw = bandsDb[index];
      return clamp(typeof raw === 'number' && Number.isFinite(raw) ? raw : 0, -12, 12);
    });
    this.applyEqualizerState();
  }

  public getLevelNormalized(): number {
    if (
      this.disposed ||
      !this.isWebAudioActive ||
      !this.ctx ||
      !this.analyser ||
      !this.analyserBuffer ||
      this.muted ||
      this.ctx.state !== 'running' ||
      (this.videoEl && this.videoEl.paused)
    ) {
      return 0;
    }

    try {
      this.analyser.getByteTimeDomainData(this.analyserBuffer);
      let sumSquares = 0;
      const len = this.analyserBuffer.length;
      for (let i = 0; i < len; i += 1) {
        const centered = (this.analyserBuffer[i] - 128) / 128;
        sumSquares += centered * centered;
      }
      const rms = Math.sqrt(sumSquares / len);
      return clamp(rms * 2.4, 0, 1);
    } catch {
      return 0;
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.isWebAudioActive = false;
    this.cleanupGraphOnly();
    this.videoEl = null;
  }

  private applyVolumeState(): void {
    const linearTarget = this.muted
      ? 0
      : (this.volumePercent / 100) * this.osMasterMultiplier;

    if (this.isWebAudioActive && this.ctx && this.masterOverdriveGain) {
      if (this.videoEl) {
        this.videoEl.volume = 1;
        this.videoEl.muted = this.muted;
      }
      const clampedGain = clamp(linearTarget, 0, 2);
      try {
        this.masterOverdriveGain.gain.setTargetAtTime(
          clampedGain,
          this.ctx.currentTime,
          0.015,
        );
      } catch {
        this.masterOverdriveGain.gain.value = clampedGain;
      }
      return;
    }

    if (this.videoEl) {
      this.videoEl.muted = this.muted;
      this.videoEl.volume = clamp(linearTarget, 0, 1);
    }
  }

  private applyEqualizerState(): void {
    if (!this.isWebAudioActive || !this.ctx || !this.preampGain) {
      return;
    }

    const now = this.ctx.currentTime;
    const targetPreamp = this.eqEnabled ? dbToLinear(this.eqPreampDb) : 1;

    try {
      this.preampGain.gain.setTargetAtTime(targetPreamp, now, 0.015);
    } catch {
      this.preampGain.gain.value = targetPreamp;
    }

    for (let i = 0; i < this.eqFilters.length; i += 1) {
      const filter = this.eqFilters[i];
      const gainDb = this.eqEnabled ? (this.eqBandsDb[i] ?? 0) : 0;
      try {
        filter.gain.setTargetAtTime(gainDb, now, 0.015);
      } catch {
        filter.gain.value = gainDb;
      }
    }
  }

  private cleanupGraphOnly(): void {
    const nodes: Array<AudioNode | null> = [
      this.sourceNode,
      this.preampGain,
      ...this.eqFilters,
      this.masterOverdriveGain,
      this.analyser,
    ];

    for (const node of nodes) {
      if (!node) continue;
      try {
        node.disconnect();
      } catch {
        // Ignore already-disconnected nodes
      }
    }

    if (this.ctx) {
      const ctxToClose = this.ctx;
      this.ctx = null;
      if (ctxToClose.state !== 'closed') {
        void ctxToClose.close().catch(() => undefined);
      }
    }

    this.sourceNode = null;
    this.preampGain = null;
    this.eqFilters = [];
    this.masterOverdriveGain = null;
    this.analyser = null;
    this.analyserBuffer = null;
  }
}
