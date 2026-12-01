// Left thumb steers, right thumb works the pedals. Keyboard works too.
export class Input {
  constructor() {
    this.steer = 0
    this.gas = false
    this.brake = false
    this.keys = new Set()
    this.touchSteer = 0
    this.touchGas = false
    this.touchBrake = false

    const zone = document.getElementById('steer-zone')
    const base = document.getElementById('steer-base')
    const knob = document.getElementById('steer-knob')
    let sid = null, sx = 0
    const RANGE = 60
    const setKnob = (v) => { knob.style.transform = `translateX(${(v * 46).toFixed(1)}px)` }
    zone.addEventListener('pointerdown', (e) => {
      e.preventDefault()
      sid = e.pointerId
      sx = e.clientX
      zone.setPointerCapture(e.pointerId)
      // the base follows your thumb so you can grab anywhere
      const r = zone.getBoundingClientRect()
      base.style.left = Math.max(4, Math.min(r.width - 154, e.clientX - r.left - 75)) + 'px'
      base.style.bottom = Math.max(10, Math.min(r.height - 70, r.bottom - e.clientY - 32)) + 'px'
    })
    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== sid) return
      this.touchSteer = Math.max(-1, Math.min(1, (e.clientX - sx) / RANGE))
      setKnob(this.touchSteer)
    })
    const endSteer = (e) => {
      if (e.pointerId !== sid) return
      sid = null
      this.touchSteer = 0
      setKnob(0)
    }
    zone.addEventListener('pointerup', endSteer)
    zone.addEventListener('pointercancel', endSteer)

    const pedal = (id, key) => {
      const el = document.getElementById(id)
      const ids = new Set()
      const sync = () => { this[key] = ids.size > 0; el.classList.toggle('on', ids.size > 0) }
      el.addEventListener('pointerdown', (e) => { e.preventDefault(); ids.add(e.pointerId); el.setPointerCapture(e.pointerId); sync() })
      const up = (e) => { ids.delete(e.pointerId); sync() }
      el.addEventListener('pointerup', up)
      el.addEventListener('pointercancel', up)
      el.addEventListener('lostpointercapture', up)
      el.addEventListener('contextmenu', (e) => e.preventDefault())
    }
    pedal('gas', 'touchGas')
    pedal('brake', 'touchBrake')

    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code)
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault()
    })
    window.addEventListener('keyup', (e) => this.keys.delete(e.code))
    window.addEventListener('blur', () => this.keys.clear())
  }

  read() {
    const k = this.keys
    let ks = 0
    if (k.has('ArrowLeft') || k.has('KeyA')) ks -= 1
    if (k.has('ArrowRight') || k.has('KeyD')) ks += 1
    this.steer = ks !== 0 ? ks : this.touchSteer
    this.gas = this.touchGas || k.has('ArrowUp') || k.has('KeyW')
    this.brake = this.touchBrake || k.has('ArrowDown') || k.has('KeyS') || k.has('Space')
    return this
  }
}
