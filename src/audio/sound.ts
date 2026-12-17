class SoundManager {
  private bgm: HTMLAudioElement | null = null
  private ctx: AudioContext | null = null
  private muted = false

  constructor() {
    try {
      this.muted = localStorage.sathyaMuted === '1'
    } catch {
      this.muted = false
    }
  }

  private ensureBgm(): HTMLAudioElement {
    if (!this.bgm) {
      this.bgm = new Audio('/assets/audio/bgm.mp3')
      this.bgm.loop = true
      this.bgm.volume = 0.38
      this.bgm.preload = 'auto'
    }
    return this.bgm
  }

  private ensureCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (AudioCtx) this.ctx = new AudioCtx()
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume()
    }
    return this.ctx
  }

  unlockAndPlayBgm(): void {
    this.ensureCtx()
    if (this.muted || document.hidden) return
    const bgm = this.ensureBgm()
    void bgm.play().catch(() => {
      // Autoplay may still be blocked if called outside a user gesture
    })
  }

  pauseBgm(): void {
    this.bgm?.pause()
  }

  playCoin(): void {
    if (this.muted) return
    const ctx = this.ensureCtx()
    if (!ctx) return
    const now = ctx.currentTime
    // Two-tone bright arcade coin chime (B5 -> E6)
    const freqs = [987.77, 1318.51]
    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      const t = now + idx * 0.055
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(freq, t)
      gain.gain.setValueAtTime(0.001, t)
      gain.gain.exponentialRampToValueAtTime(0.16, t + 0.01)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.17)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(t)
      osc.stop(t + 0.18)
    })
  }

  playBoost(): void {
    if (this.muted) return
    const ctx = this.ensureCtx()
    if (!ctx) return
    const now = ctx.currentTime
    ;[523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      const t = now + idx * 0.06
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, t)
      gain.gain.setValueAtTime(0.001, t)
      gain.gain.exponentialRampToValueAtTime(0.18, t + 0.015)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(t)
      osc.stop(t + 0.25)
    })
  }

  isMuted(): boolean {
    return this.muted
  }

  toggleMute(playMusic: boolean): boolean {
    this.muted = !this.muted
    try {
      localStorage.sathyaMuted = this.muted ? '1' : '0'
    } catch {
      // ignore
    }
    if (this.muted) {
      this.pauseBgm()
    } else if (playMusic) {
      this.unlockAndPlayBgm()
    }
    return this.muted
  }

  dispose(): void {
    this.pauseBgm()
    this.bgm = null
    if (this.ctx) {
      void this.ctx.close()
      this.ctx = null
    }
  }
}

export const sound = new SoundManager()
