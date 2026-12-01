import * as THREE from 'three'
import { B, BARS, SPOTS, toWorld, route, pathLength, RAIL_Z } from './map.js'
import { makePerson } from './vehicles.js'
import * as L from './lines.js'

const START_CLOCK = 75
const MAX_WAITING = 6
const PICK_R = 16
const DROP_R = 18
const COLORS = { short: '#5cff7a', mid: '#ffd23a', long: '#ff4a3a' }

function beam(color, h, r) {
  const g = new THREE.CylinderGeometry(r, r, h, 16, 1, true).translate(0, h / 2, 0)
  const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })
  return new THREE.Mesh(g, m)
}
function ring(color, r) {
  const g = new THREE.RingGeometry(r - 1.2, r, 40).rotateX(-Math.PI / 2)
  const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false, fog: false })
  const mesh = new THREE.Mesh(g, m)
  mesh.position.y = 0.15
  return mesh
}

export class Game {
  constructor(scene, cab, traffic, hud, audio) {
    this.scene = scene
    this.cab = cab
    this.traffic = traffic
    this.hud = hud
    this.audio = audio
    this.waiting = []
    this.ride = null
    this.state = 'title'
    this.best = 0
    try { this.best = +localStorage.getItem('crudecab.best') || 0 } catch (e) { /* private mode */ }
    // destination marker
    this.destBeam = beam('#ffcf4a', 90, 7)
    this.destRing = ring('#ffcf4a', DROP_R)
    this.destBeam.visible = this.destRing.visible = false
    scene.add(this.destBeam, this.destRing)
    this.particles = []
    this.puffGeo = new THREE.IcosahedronGeometry(0.5, 0)
  }

  start() {
    for (const w of this.waiting) this.removeWaiting(w)
    this.waiting = []
    this.ride = null
    this.clock = START_CLOCK
    this.cash = 0
    this.fares = 0
    this.tipsTotal = 0
    this.bestCombo = 0
    this.crashes = 0
    this.pukes = 0
    this.miles = 0
    this.time = 0
    this.combo = 0
    this.lastTrick = -9
    this.driftAcc = 0
    this.fastT = 0
    this.muttT = 6
    this.routeT = 0
    this.route = null
    this.lastRailSide = Math.sign(this.cab.z - RAIL_Z)
    this.trainDodgeArm = 0
    this.cab.reset(3.3, 2.6 * B, Math.PI)
    this.cab.mesh.userData.passenger.visible = false
    this.spawnAt(SPOTS.findIndex((s) => s.name === 'Downtown Broadway'))
    while (this.waiting.length < MAX_WAITING) this.spawn()
    this.state = 'play'
    this.hud.toast('Pick up the roughnecks. Haul them to the bar. Beat the clock.', 4)
    this.audio.say('Need me a fare.', { pitch: 0.6 })
  }

  // ------------------------------------------------------------ passengers
  spawn() {
    const used = new Set(this.waiting.map((w) => w.spotIdx))
    const near = []
    const any = []
    SPOTS.forEach((s, i) => {
      if (used.has(i)) return
      const [x, z] = toWorld(s.at)
      const d = Math.hypot(x - this.cab.x, z - this.cab.z)
      if (d < 50) return
      any.push(i)
      if (d < 600) near.push(i)
    })
    const pool = near.length && Math.random() < 0.65 ? near : any
    if (!pool.length) return
    this.spawnAt(pool[Math.floor(Math.random() * pool.length)])
  }

  pickBar(excludeId) {
    const opts = BARS.filter((b) => b.id !== excludeId)
    const total = opts.reduce((a, b) => a + b.weight, 0)
    let r = Math.random() * total
    for (const b of opts) { r -= b.weight; if (r <= 0) return b }
    return opts[0]
  }

  spawnAt(spotIdx, fromBar) {
    const s = SPOTS[spotIdx] || null
    const [x, z] = fromBar ? toWorld(fromBar.zone) : toWorld(s.at)
    const bar = this.pickBar(fromBar && fromBar.id)
    const [bx, bz] = toWorld(bar.zone)
    const rt = route(x, z, 0, bx, bz)
    const len = rt ? pathLength(rt.pts) : Math.hypot(bx - x, bz - z) * 1.3
    const cls = len < 750 ? 'short' : len < 1500 ? 'mid' : 'long'
    const hard = Math.random() < 0.6
    const shirt = L.pick(['#1f3f8a', '#c8a050', '#d0d0c8', '#ff7a1a', '#2a6a3a', '#7a2020', '#3a3a3a'])
    const hat = hard ? L.pick(['#f4f4f4', '#ffd000', '#ff6a00', '#2a60c0']) : L.pick(['#6b4423', '#2a2018', '#c8b48a'])
    const person = makePerson(shirt, hat, hard)
    const rg = ring(COLORS[cls], 7)
    const bm = beam(COLORS[cls], 46, 2.2)
    const g = new THREE.Group()
    g.add(person, rg, bm)
    g.position.set(x, 0, z)
    this.scene.add(g)
    const w = {
      spotIdx: fromBar ? -1 : spotIdx, x, z, bar, len, cls, g, person,
      name: L.pick(L.NAMES), job: L.pick(L.JOBS), hard, fromBar: !!fromBar,
      place: fromBar ? fromBar.name : s.name, phase: Math.random() * 6, ready: (this.time || 0) + (fromBar ? 1.6 : 0),
    }
    this.waiting.push(w)
    return w
  }

  removeWaiting(w) {
    this.scene.remove(w.g)
    w.g.traverse((o) => {
      if (!o.isMesh) return
      o.geometry.dispose()
      if (o.material.transparent) o.material.dispose()
    })
  }

  // ------------------------------------------------------------ tricks
  trick(name, amount, line) {
    if (!this.ride) return
    const t = this.time
    this.combo = t - this.lastTrick < 3 ? this.combo + 1 : 1
    this.lastTrick = t
    this.bestCombo = Math.max(this.bestCombo, this.combo)
    const v = Math.round(amount * this.combo)
    this.ride.tips += v
    this.hud.popup(`${name} +$${v}${this.combo > 1 ? '  x' + this.combo : ''}`, this.combo > 2 ? 'hot' : '')
    this.audio.sfx.trick(this.combo)
    if (line && Math.random() < 0.5) this.speak(L.pick(line))
  }

  speak(text, who) {
    this.hud.bubble(text, who || (this.ride ? this.ride.p.name : 'Cowboy'))
    this.audio.say(text, this.ride ? { pitch: this.ride.pitch, rate: 1.05 } : { pitch: 0.6 })
  }

  // ------------------------------------------------------------ main update
  update(dt, events) {
    if (this.state !== 'play') return
    const cab = this.cab
    this.time += dt
    this.clock -= dt
    this.miles += cab.speed * dt
    const speed = cab.speed

    // events from physics
    for (const e of events) {
      if (e.type === 'crash' || e.type === 'train') {
        const impact = e.type === 'train' ? 40 : e.impact
        this.crashes++
        this.audio.sfx.crash(Math.min(1, impact / 30))
        this.hud.shake(Math.min(1, impact / 25))
        this.combo = 0
        if (this.ride) {
          this.ride.tips = Math.floor(this.ride.tips * 0.85)
          this.ride.queasy += impact * 1.4 + (e.type === 'train' ? 40 : 0)
          if (Math.random() < 0.7) this.speak(L.pick(e.type === 'train' ? L.TRAIN : L.CRASH))
        }
        if (e.type === 'train') this.hud.popup('HIT BY A TRAIN', 'bad')
      } else if (e.type === 'near') {
        this.trick('NEAR MISS', 3, L.NEAR)
      } else if (e.type === 'land') {
        if (e.air > 0.45) {
          const big = e.air > 1.1
          this.trick(big ? 'BIG AIR' : 'AIR', Math.round(e.air * (big ? 10 : 7)), L.AIR)
        }
        this.audio.sfx.land()
      } else if (e.type === 'bump') {
        this.audio.sfx.bump()
      }
    }

    // drift and speed tricks
    if (cab.drift > 0.5) {
      this.driftAcc += dt
      if (this.driftAcc > 0.7) { this.driftAcc = 0; this.trick('DRIFT', 2, L.DRIFT) }
    } else this.driftAcc = 0
    if (speed > 41 && cab.y <= 0) {
      this.fastT += dt
      if (this.fastT > 2.5) { this.fastT = 0; this.trick("HAULIN'", 3) }
    } else this.fastT = 0
    // dodging the train
    const side = Math.sign(cab.z - RAIL_Z)
    if (side !== this.lastRailSide && side !== 0) {
      if (this.traffic.trainNear) this.trainDodgeArm = 0.6
      this.lastRailSide = side
    }
    if (this.trainDodgeArm > 0) {
      this.trainDodgeArm -= dt
      if (this.trainDodgeArm <= 0 && !events.some((e) => e.type === 'train')) this.trick('TRAIN DODGE', 12, L.TRAIN)
    }
    if (events.some((e) => e.type === 'train')) this.trainDodgeArm = 0

    // passengers waving and getting picked up
    for (const w of this.waiting) {
      w.phase += dt
      w.person.userData.arm.rotation.z = Math.PI + Math.sin(w.phase * 7) * 0.5
      w.person.rotation.y = Math.atan2(cab.x - w.x, cab.z - w.z)
      if (!this.ride && this.time > w.ready && Math.hypot(cab.x - w.x, cab.z - w.z) < PICK_R && speed < 11) {
        this.pickUp(w)
        break
      }
    }

    if (this.ride) this.updateRide(dt)
    else {
      this.muttT -= dt
      if (this.muttT < 0) { this.muttT = 14 + Math.random() * 10; this.speak(L.pick(L.MUTTER), 'Cowboy') }
    }

    // route guidance, a few times a second
    this.routeT -= dt
    if (this.routeT <= 0) {
      this.routeT = 0.35
      let tx, tz
      if (this.ride) [tx, tz] = toWorld(this.ride.bar.zone)
      else {
        let best = null, bd = 1e9
        for (const w of this.waiting) {
          const d = Math.hypot(w.x - cab.x, w.z - cab.z)
          if (d < bd) { bd = d; best = w }
        }
        if (best) { tx = best.x; tz = best.z }
      }
      this.route = tx !== undefined ? route(cab.x, cab.z, cab.h, tx, tz) : null
      this.target = tx !== undefined ? [tx, tz] : null
    }

    this.updateParticles(dt)

    if (this.clock <= 0) this.end()
  }

  pickUp(w) {
    this.waiting.splice(this.waiting.indexOf(w), 1)
    this.removeWaiting(w)
    const fareTime = 8 + w.len / 24
    this.ride = {
      p: w, bar: w.bar, fareTime, left: fareTime, tips: 0, queasy: 0,
      base: Math.round(5 + w.len / 36), chatT: 5 + Math.random() * 4, slowSaid: false, queasySaid: false,
      pitch: w.hard ? 0.75 + Math.random() * 0.3 : 0.5 + Math.random() * 0.3,
    }
    this.clock += 2
    this.cab.mesh.userData.passenger.visible = true
    const [bx, bz] = toWorld(w.bar.zone)
    this.destBeam.position.set(bx, 0, bz)
    this.destRing.position.set(bx, 0.15, bz)
    this.destBeam.visible = this.destRing.visible = true
    this.destBeam.material.color.set(w.bar.color)
    this.destRing.material.color.set(w.bar.color)
    this.audio.sfx.door()
    const lines = w.fromBar ? L.BARHOP : L.PICKUP
    this.speak(L.pick(lines).replace('{bar}', w.bar.short))
    this.hud.fare(this.ride)
    this.hud.popup('+2 SEC', 'time')
    while (this.waiting.length < MAX_WAITING - 1) this.spawn()
  }

  updateRide(dt) {
    const r = this.ride
    const cab = this.cab
    r.left -= dt
    r.queasy = Math.max(0, r.queasy - dt * 2.5)
    r.chatT -= dt
    if (r.chatT <= 0) { r.chatT = 7 + Math.random() * 6; this.speak(L.pick(L.CHATTER)) }
    if (!r.slowSaid && r.left < r.fareTime * 0.3) { r.slowSaid = true; this.speak(L.pick(L.SLOW)) }
    if (!r.queasySaid && r.queasy > 65) { r.queasySaid = true; this.speak(L.pick(L.QUEASY)) }
    if (r.queasy >= 100) {
      this.pukes++
      r.queasy = 30
      r.queasySaid = false
      r.tips = 0
      this.speak(L.pick(L.PUKE))
      this.hud.popup('FARE HURLED. TIPS GONE.', 'bad')
      this.audio.sfx.puke()
      for (let i = 0; i < 26; i++) this.puff(cab.x + Math.cos(cab.h) * 1.2, 1.7, cab.z - Math.sin(cab.h) * 1.2, '#9acd32', (Math.random() - 0.5) * 6 + Math.cos(cab.h) * 8, Math.random() * 5, (Math.random() - 0.5) * 6 - Math.sin(cab.h) * 8)
    }
    if (r.left <= 0) {
      // fare walks
      this.speak(L.pick(L.BAIL))
      this.hud.popup('FARE BAILED', 'bad')
      this.endRide()
      return
    }
    const [bx, bz] = toWorld(r.bar.zone)
    if (Math.hypot(cab.x - bx, cab.z - bz) < DROP_R && cab.speed < 11) this.dropOff()
  }

  dropOff() {
    const r = this.ride
    const k = r.left / r.fareTime
    let bonus, rating, lines
    if (k > 0.5) { bonus = 12; rating = 'HAULED BUTT'; lines = L.DROP_FAST }
    else if (k > 0.22) { bonus = 8; rating = 'NOT BAD'; lines = L.DROP_OK }
    else { bonus = 4; rating = 'SLOWPOKE'; lines = L.DROP_SLOW }
    const pay = r.base + r.tips
    this.cash += pay
    this.tipsTotal += r.tips
    this.fares++
    this.clock += bonus
    this.audio.sfx.cash()
    this.speak(L.pick(lines))
    this.hud.delivered(rating, r.base, r.tips, bonus, r.bar.name)
    const bar = r.bar
    this.endRide()
    // sometimes somebody walks out of the bar wanting the other bar
    if (Math.random() < 0.45) {
      const w = this.spawnAt(-1, bar)
      // they walk out the front door, between the building and the lot
      const [zx, zz] = toWorld(bar.zone)
      w.x = zx + (bar.build.x * B - zx) * 0.38
      w.z = zz + (bar.build.z * B - zz) * 0.38
      w.g.position.set(w.x, 0, w.z)
    }
  }

  endRide() {
    this.ride = null
    this.combo = 0
    this.destBeam.visible = this.destRing.visible = false
    this.cab.mesh.userData.passenger.visible = false
    this.hud.fare(null)
    while (this.waiting.length < MAX_WAITING) this.spawn()
  }

  end() {
    this.state = 'over'
    if (this.ride) this.endRide()
    const isBest = this.cash > this.best
    if (isBest) {
      this.best = this.cash
      try { localStorage.setItem('crudecab.best', String(this.best)) } catch (e) { /* ignore */ }
    }
    this.audio.sfx.over()
    this.hud.gameOver({
      cash: this.cash, fares: this.fares, tips: this.tipsTotal, combo: this.bestCombo,
      crashes: this.crashes, pukes: this.pukes, miles: this.miles / 640, best: this.best, isBest,
    })
  }

  // ------------------------------------------------------------ particles (puke, dust)
  puff(x, y, z, color, vx, vy, vz) {
    if (this.particles.length > 120) return
    const m = new THREE.Mesh(this.puffGeo, new THREE.MeshBasicMaterial({ color, transparent: true }))
    m.position.set(x, y, z)
    m.scale.setScalar(0.4 + Math.random() * 0.4)
    this.scene.add(m)
    this.particles.push({ m, vx, vy, vz, life: 1.2 })
  }

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]
      p.life -= dt
      p.vy -= 14 * dt
      p.m.position.x += p.vx * dt
      p.m.position.y = Math.max(0.1, p.m.position.y + p.vy * dt)
      p.m.position.z += p.vz * dt
      p.m.material.opacity = Math.max(0, p.life)
      if (p.life <= 0) {
        this.scene.remove(p.m)
        p.m.material.dispose()
        this.particles.splice(i, 1)
      }
    }
  }
}
