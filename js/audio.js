// Web Audio SFX + Chiptune Radio Engine for iOS/iPadOS Safari & Desktop
class PspAudio {
  constructor() {
    this.ctx = null;
    this.buffers = new Map();
    this.sfxEnabled = true;
    this.station = 'HOLIDAY'; // HOLIDAY, ARCADE, ROCK, POP, COUNTRY, CHILL, OFF
    this.musicTimer = null;
    this.stepIdx = 0;
    this.loaded = false;
    this.sfxNames = [
      'alarm', 'checkpoint', 'click', 'gameover',
      'hurt', 'jump', 'orb', 'pouch', 'stomp', 'victory'
    ];
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.loaded) {
      this.loaded = true;
      for (const name of this.sfxNames) {
        fetch(`./assets/media/${name}.wav`)
          .then((r) => r.arrayBuffer())
          .then((buf) => this.ctx.decodeAudioData(buf))
          .then((audioBuf) => this.buffers.set(name, audioBuf))
          .catch(() => {});
      }
    }
  }

  play(name, vol = 0.85, rate = 1.0) {
    if (!this.sfxEnabled || !this.ctx) return;
    const buf = this.buffers.get(name);
    if (!buf) {
      this.tone(name === 'click' ? 760 : 520, 0.06, 'square', 0.14 * vol);
      return;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(g);
    g.connect(this.ctx.destination);
    src.start(0);
  }

  tone(freq, dur, type = 'square', vol = 0.15, slideTo = null) {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + dur);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  }

  playBark() {
    this.tone(360, 0.08, 'sawtooth', 0.18, 520);
    setTimeout(() => this.tone(420, 0.09, 'sawtooth', 0.15, 290), 95);
  }
  playAlertBuzz() {
    this.tone(240, 0.12, 'sawtooth', 0.16, 180);
    setTimeout(() => this.tone(240, 0.12, 'sawtooth', 0.16, 180), 140);
  }
  playPhoneRing() {
    this.tone(880, 0.09, 'triangle', 0.18);
    setTimeout(() => this.tone(1120, 0.11, 'triangle', 0.18), 100);
  }
  playCashRegister() {
    this.tone(1046, 0.08, 'triangle', 0.18);
    setTimeout(() => this.tone(1568, 0.16, 'triangle', 0.2), 75);
  }
  playThunderClap() {
    this.tone(95, 0.38, 'sawtooth', 0.25, 42);
  }
  playBreakerSwitch() {
    this.tone(180, 0.07, 'square', 0.22, 620);
  }
  playTruckHorn() {
    this.tone(220, 0.22, 'sawtooth', 0.2);
    this.tone(277, 0.22, 'sawtooth', 0.16);
  }
  playCarHorn() {
    this.tone(410, 0.12, 'square', 0.14);
  }
  playPoliceSiren() {
    this.tone(680, 0.14, 'sine', 0.14, 980);
    setTimeout(() => this.tone(980, 0.14, 'sine', 0.14, 680), 145);
  }

  startMusic() {
    this.stopMusic();
    if (this.station === 'OFF') return;
    const melodies = {
      HOLIDAY: [
        [659, 262], [0, 0], [659, 262], [659, 0], [659, 262], [0, 0], [659, 330], [659, 0],
        [659, 262], [784, 0], [523, 262], [587, 0], [659, 262], [0, 196], [0, 0], [0, 0],
        [698, 175], [698, 0], [698, 175], [698, 0], [698, 175], [659, 0], [659, 262], [659, 0],
        [659, 196], [587, 0], [587, 196], [659, 0], [587, 196], [0, 0], [784, 196], [0, 0]
      ],
      ARCADE: [
        [523, 131], [0, 0], [659, 131], [784, 0], [659, 131], [0, 0], [523, 196], [0, 0],
        [587, 147], [0, 0], [698, 147], [880, 0], [784, 196], [0, 0], [659, 196], [0, 0]
      ],
      ROCK: [
        [330, 110], [0, 110], [392, 110], [440, 0], [392, 110], [330, 0], [294, 98], [0, 98],
        [330, 110], [0, 110], [440, 110], [494, 0], [440, 147], [392, 0], [330, 110], [0, 0]
      ],
      POP: [
        [523, 131], [587, 0], [659, 131], [0, 0], [587, 147], [523, 0], [440, 110], [0, 0],
        [523, 131], [659, 0], [784, 196], [0, 0], [659, 196], [587, 0], [523, 131], [0, 0]
      ],
      COUNTRY: [
        [392, 98], [440, 0], [494, 147], [587, 0], [494, 98], [440, 0], [392, 147], [330, 0],
        [392, 98], [494, 0], [587, 147], [659, 0], [587, 196], [494, 0], [392, 98], [0, 0]
      ],
      CHILL: [
        [330, 131], [0, 0], [392, 0], [0, 0], [494, 165], [0, 0], [440, 0], [0, 0],
        [330, 147], [0, 0], [392, 0], [0, 0], [523, 196], [0, 0], [494, 0], [0, 0]
      ]
    };
    const steps = melodies[this.station] || melodies.ARCADE;
    this.musicTimer = setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || document.hidden || this.station === 'OFF') return;
      const [lead, bass] = steps[this.stepIdx % steps.length];
      this.stepIdx++;
      const now = this.ctx.currentTime;
      if (lead > 0) this.scheduleNote(lead, now, 0.16, this.station === 'CHILL' ? 'sine' : 'triangle', 0.022);
      if (bass > 0) this.scheduleNote(bass, now, 0.18, 'triangle', 0.018);
    }, 190);
  }

  scheduleNote(freq, now, dur, type, peakVol) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(peakVol, now + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  stopMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}
window.PspAudio = PspAudio;
