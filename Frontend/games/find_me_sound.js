window.FIND_ME_SFX = (() => {
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.muted = false;
      this.unlocked = false;
      this.lastTickAt = 0;
      this.lastWrongAt = 0;
      this.musicTimer = null;
      this.musicStep = 0;
      this.musicActive = false;
      this.notes = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
      this.musicMelody = [
        523.25, 659.25, 783.99, 659.25,
        587.33, 698.46, 880, 698.46,
        659.25, 783.99, 1046.5, 783.99,
        698.46, 659.25, 587.33, 523.25
      ];
      this.musicBass = [130.81, 174.61, 164.81, 196];
    }

    _initGraph() {
      if (this.ctx) return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) {
        console.warn("Find Me sound is unavailable: Web Audio is not supported.");
        return;
      }

      try {
        this.ctx = new AudioCtx();
        const compressor = this.ctx.createDynamicsCompressor();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.9;
        this.master.connect(compressor);
        compressor.connect(this.ctx.destination);
      } catch (error) {
        this.ctx = null;
        this.master = null;
        console.warn("Find Me sound could not be initialized.", error);
      }
    }

    ensureContext() {
      if (this.muted) return null;
      this._initGraph();
      if (!this.ctx) return null;

      if (this.ctx.state === "suspended") {
        this.ctx.resume().then(() => {
          const wasUnlocked = this.unlocked;
          this.unlocked = Boolean(this.ctx && this.ctx.state === "running");
          this._updateHint();
          if (!wasUnlocked && this.unlocked) this.playMatch(2);
        }).catch(error => {
          console.warn("Find Me sound could not resume.", error);
        });
      } else if (this.ctx.state === "running") {
        this.unlocked = true;
        this._updateHint();
      }
      return this.ctx.state === "running" ? this.ctx : null;
    }

    tryUnlock() {
      this.ensureContext();
    }

    unlockFromGesture() {
      if (this.muted) return;
      this._initGraph();
      if (!this.ctx) return;
      if (this.ctx.state === "suspended") {
        this.ctx.resume().then(() => {
          const wasUnlocked = this.unlocked;
          this.unlocked = Boolean(this.ctx && this.ctx.state === "running");
          this._updateHint();
          if (!wasUnlocked && this.unlocked) this.playMatch(2);
        }).catch(error => {
          console.warn("Find Me sound could not resume.", error);
        });
      } else if (this.ctx.state === "running") {
        this.unlocked = true;
        this._updateHint();
      }
    }

    _updateHint() {
      const hint = document.getElementById("audio-hint");
      if (hint && (this.unlocked || this.muted)) hint.classList.add("hidden");
    }

    setMuted(muted, playUnmuteCue = false) {
      const wasMuted = this.muted;
      this.muted = Boolean(muted);
      this._updateHint();
      if (this.muted) {
        this._clearMusicTimer();
      } else if (this.musicActive) {
        this._startMusicTimer();
      }
      if (wasMuted && !this.muted && playUnmuteCue) this.playMatch(0);
      return this.muted;
    }

    toggleMute() {
      return this.setMuted(!this.muted, true);
    }

    _tone(freqStart, freqEnd, duration, type = "sine", gain = 0.28, delay = 0) {
      const ctx = this.ensureContext();
      if (!ctx || !this.master) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      if (freqEnd && freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
      }
      amp.gain.setValueAtTime(0.0001, now);
      amp.gain.linearRampToValueAtTime(gain, now + Math.min(0.015, duration * 0.2));
      amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(amp);
      amp.connect(this.master);
      osc.start(now);
      osc.stop(now + duration + 0.03);
    }

    playMatch(streak = 0) {
      const note = this.notes[streak % this.notes.length];
      this._tone(note, note * 1.15, 0.22, "triangle", 0.34);
      this._tone(note * 1.5, note * 1.5, 0.24, "sine", 0.22, 0.05);
    }

    playWrong() {
      const now = performance.now();
      if (now - this.lastWrongAt < 360) return;
      this.lastWrongAt = now;
      this._tone(260, 170, 0.18, "triangle", 0.22);
    }

    playHoverTick(progress) {
      const now = performance.now();
      if (now - this.lastTickAt < 130) return;
      this.lastTickAt = now;
      const frequency = 440 + progress * 440;
      this._tone(frequency, frequency * 1.05, 0.07, "sine", 0.12);
    }

    playStart() {
      [523.25, 659.25, 783.99, 1046.5].forEach((note, index) => {
        this._tone(note, note, 0.24, "triangle", 0.32, index * 0.07);
      });
    }

    startMusic() {
      if (this.musicActive) return;
      this.musicActive = true;
      this.musicStep = 0;
      this._startMusicTimer();
    }

    _startMusicTimer() {
      if (this.muted || !this.musicActive || this.musicTimer !== null) return;
      this.musicTimer = window.setInterval(() => {
        const step = this.musicStep % this.musicMelody.length;
        const melodyNote = this.musicMelody[step];
        this._tone(melodyNote, melodyNote, 0.23, "triangle", 0.065);

        if (step % 4 === 0) {
          const bassNote = this.musicBass[Math.floor(step / 4) % this.musicBass.length];
          this._tone(bassNote, bassNote, 0.42, "sine", 0.025);
        }
        this.musicStep += 1;
      }, 300);
    }

    _clearMusicTimer() {
      if (this.musicTimer === null) return;
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }

    stopMusic() {
      this.musicActive = false;
      this._clearMusicTimer();
    }

    playGameOver() {
      [783.99, 659.25, 783.99, 1046.5, 1318.5].forEach((note, index) => {
        this._tone(note, note, 0.3, "triangle", 0.32, index * 0.09);
      });
    }
  }

  const sound = new SoundEngine();
  window.addEventListener("pointerdown", () => sound.unlockFromGesture(), { passive: true });
  window.addEventListener("click", () => sound.unlockFromGesture(), { passive: true });
  window.addEventListener("touchstart", () => sound.unlockFromGesture(), { passive: true });
  window.addEventListener("keydown", () => sound.unlockFromGesture());
  return sound;
})();
