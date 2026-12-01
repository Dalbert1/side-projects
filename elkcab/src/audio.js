// Little synth: engine drone, sound effects, a honky tonk radio loop and the passenger's voice.
export class Audio {
  constructor() {
    this.ac = null
    this.muted = false
    try { this.muted = localStorage.getItem('crudecab.mute') === '1' } catch (e) { /* ignore */ }
    this.voice = 'speechSynthesis' in window
    this.sfx = {
      trick: (c) => this.tone(520 + Math.min(c, 6) * 90, 0.1, 'square', 0.04, 0, 0),
      crash: (k) => { this.noise(0.35, 0.18 * (0.4 + k), 600); this.tone(120, 0.25, 'sawtooth', 0.08 * k, 50) },
      bump: () => this.noise(0.12, 0.08, 300),
      land: () => this.noise(0.15, 0.08, 220),
      door: () => { this.tone(300, 0.08, 'square', 0.05, 200); this.tone(180, 0.1, 'square', 0.05, 120, 0.12) },
      cash: () => { [988, 1319, 1976].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.07, 0, i * 0.07)); this.noise(0.08, 0.05, 5000) },
      puke: () => { this.tone(220, 0.5, 'sawtooth', 0.06, 70); this.noise(0.5, 0.08, 400) },
      over: () => [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.08, f * 0.8, i * 0.22)),
      horn: () => { this.tone(415, 0.35, 'square', 0.05); this.tone(523, 0.35, 'square', 0.04) },
    }
  }

  unlock() {
    try {
      if (!this.ac) {
        this.ac = new (window.AudioContext || window.webkitAudioContext)()
        this.master = this.ac.createGain()
        this.master.gain.value = this.muted ? 0 : 1
        this.master.connect(this.ac.destination)
        this.startEngine()
        this.startRadio()
      }
      if (this.ac.state === 'suspended') this.ac.resume()
    } catch (e) { this.ac = null }
  }

  setMuted(m) {
    this.muted = m
    try { localStorage.setItem('crudecab.mute', m ? '1' : '0') } catch (e) { /* ignore */ }
    if (this.master) this.master.gain.value = m ? 0 : 1
    if (m && this.voice) try { speechSynthesis.cancel() } catch (e) { /* ignore */ }
  }

  tone(freq, dur, type = 'square', vol = 0.05, slideTo = 0, delay = 0) {
    if (!this.ac || this.muted) return
    const t0 = this.ac.currentTime + delay
    const o = this.ac.createOscillator()
    const g = this.ac.createGain()
    o.type = type
    o.frequency.setValueAtTime(freq, t0)
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur)
    g.gain.setValueAtTime(vol, t0)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
    o.connect(g).connect(this.master)
    o.start(t0)
    o.stop(t0 + dur + 0.02)
  }

  noise(dur, vol = 0.1, freq = 2000, delay = 0) {
    if (!this.ac || this.muted) return
    const t0 = this.ac.currentTime + delay
    if (!this.nbuf) {
      const len = this.ac.sampleRate
      this.nbuf = this.ac.createBuffer(1, len, this.ac.sampleRate)
      const d = this.nbuf.getChannelData(0)
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
    }
    const src = this.ac.createBufferSource()
    src.buffer = this.nbuf
    const f = this.ac.createBiquadFilter()
    f.type = 'bandpass'
    f.frequency.value = freq
    f.Q.value = 0.8
    const g = this.ac.createGain()
    g.gain.setValueAtTime(vol, t0)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
    src.connect(f).connect(g).connect(this.master)
    src.start(t0, Math.random() * 0.5)
    src.stop(t0 + dur + 0.02)
  }

  startEngine() {
    const ac = this.ac
    this.eng = ac.createOscillator()
    this.eng.type = 'sawtooth'
    this.eng2 = ac.createOscillator()
    this.eng2.type = 'square'
    this.engF = ac.createBiquadFilter()
    this.engF.type = 'lowpass'
    this.engF.frequency.value = 400
    this.engG = ac.createGain()
    this.engG.gain.value = 0
    this.eng.connect(this.engF)
    this.eng2.connect(this.engF)
    this.engF.connect(this.engG).connect(this.master)
    this.eng.start()
    this.eng2.start()
  }

  engine(speed, gas, playing) {
    if (!this.ac || !this.eng) return
    const t = this.ac.currentTime
    // fake gear shifts so it sounds like an old V8
    const gears = [0, 12, 22, 32, 99]
    let g = 0
    while (speed > gears[g + 1]) g++
    const lo = gears[g], hi = Math.min(gears[g + 1], 50)
    const k = Math.min(1, (speed - lo) / Math.max(1, hi - lo))
    const f = 38 + k * 46 + g * 6
    this.eng.frequency.setTargetAtTime(f, t, 0.05)
    this.eng2.frequency.setTargetAtTime(f * 0.5, t, 0.05)
    this.engF.frequency.setTargetAtTime(gas ? 900 : 500, t, 0.1)
    this.engG.gain.setTargetAtTime(playing ? (gas ? 0.05 : 0.03) : 0, t, 0.1)
  }

  // Two-step radio: boom-chick bass and chord stabs, G C G D
  startRadio() {
    const ac = this.ac
    this.radio = ac.createGain()
    this.radio.gain.value = 0.0
    this.radio.connect(this.master)
    const bpm = 152
    const beat = 60 / bpm
    const prog = [[98, 196, 247, 294], [131, 262, 330, 392], [98, 196, 247, 294], [147, 294, 370, 440]]
    let next = ac.currentTime + 0.1
    let step = 0
    const melody = [392, 440, 494, 587, 494, 440, 392, 330, 294, 330, 392, 440, 392, 330, 294, 247]
    const sched = () => {
      if (!this.ac) return
      while (next < ac.currentTime + 0.25) {
        const bar = Math.floor(step / 4) % 4
        const b = step % 4
        const ch = prog[bar]
        if (b === 0 || b === 2) {
          const f = b === 0 ? ch[0] : ch[0] * 1.5
          this.radioNote(f, beat * 0.9, 'triangle', 0.22, next)
        } else {
          for (const f of ch.slice(1)) this.radioNote(f, beat * 0.35, 'square', 0.025, next)
          this.radioNoise(next)
        }
        if (step % 2 === 0 && Math.random() < 0.7) this.radioNote(melody[(step / 2) % 16] * 2, beat * 0.8, 'triangle', 0.04, next)
        next += beat
        step++
      }
    }
    this.radioTimer = setInterval(sched, 80)
  }

  radioNote(f, dur, type, vol, t0) {
    const o = this.ac.createOscillator()
    const g = this.ac.createGain()
    o.type = type
    o.frequency.value = f
    g.gain.setValueAtTime(vol, t0)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
    o.connect(g).connect(this.radio)
    o.start(t0)
    o.stop(t0 + dur + 0.02)
  }

  radioNoise(t0) {
    if (!this.nbuf) { this.noise(0.01, 0.0001); }
    if (!this.nbuf) return
    const src = this.ac.createBufferSource()
    src.buffer = this.nbuf
    const f = this.ac.createBiquadFilter()
    f.type = 'highpass'
    f.frequency.value = 6000
    const g = this.ac.createGain()
    g.gain.setValueAtTime(0.06, t0)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.06)
    src.connect(f).connect(g).connect(this.radio)
    src.start(t0, Math.random() * 0.5)
    src.stop(t0 + 0.08)
  }

  radioOn(on) {
    if (!this.radio) return
    this.radio.gain.setTargetAtTime(on ? 0.5 : 0, this.ac.currentTime, 0.3)
  }

  say(text, opts = {}) {
    if (this.muted || !this.voice) return
    try {
      speechSynthesis.cancel()
      const u = new SpeechSynthesisUtterance(text)
      u.rate = opts.rate || 1.05
      u.pitch = opts.pitch || 0.6
      u.volume = 1
      speechSynthesis.speak(u)
    } catch (e) { this.voice = false }
  }
}
