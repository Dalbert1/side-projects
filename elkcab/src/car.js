import * as THREE from 'three'
import { makeCab } from './vehicles.js'
import { cabSideTexture, roofSignTexture } from './textures.js'
import { onRoad, RAIL_Z, BOUNDS } from './map.js'

const MAX_ROAD = 46
const MAX_DIRT = 40
const MAX_GRASS = 32
const REVERSE = 13

export class Cab {
  constructor(scene) {
    this.mesh = makeCab(cabSideTexture(), roofSignTexture())
    // a touch of glow so the cab pops against the dusk
    const body = this.mesh.children[0]
    body.material = body.material.clone()
    body.material.emissive.set('#3a2a0a')
    scene.add(this.mesh)
    // headlight so the road ahead reads at dusk
    const spot = new THREE.SpotLight(0xfff0d0, 900, 90, 0.5, 0.6, 1.6)
    spot.position.set(0, 1.2, 2.2)
    spot.target.position.set(0, 0, 22)
    this.mesh.add(spot, spot.target)
    this.x = 0; this.z = 0; this.y = 0
    this.h = 0 // heading, forward = (sin h, cos h)
    this.vx = 0; this.vz = 0; this.vy = 0
    this.spin = 0
    this.steer = 0
    this.air = 0
    this.surface = 'road'
    this.drift = 0
    this.roll = 0; this.pitch = 0
    this.inWater = false
  }

  reset(x, z, h) {
    this.x = x; this.z = z; this.h = h
    this.vx = this.vz = this.vy = 0
    this.y = 0
    this.spin = 0
    this.steer = 0
    this.air = 0
    this.justReset = true
  }

  get speed() { return Math.hypot(this.vx, this.vz) }
  get fwd() { return Math.sin(this.h) * this.vx + Math.cos(this.h) * this.vz }

  update(dt, input, col, world) {
    const ev = []
    const grounded = this.y <= 0.001

    // what are we driving on
    const rd = onRoad(this.x, this.z)
    this.road = rd
    this.surface = rd ? (rd.road.kind === 'dirt' ? 'dirt' : 'road') : 'grass'
    if (world.inLake(this.x, this.z)) this.surface = 'water'
    this.inWater = this.surface === 'water'
    const max = { road: MAX_ROAD, dirt: MAX_DIRT, grass: MAX_GRASS, water: 9 }[this.surface]

    this.steer += (input.steer - this.steer) * Math.min(1, dt * 7)

    // forward speed before turning, used for steering feel
    let vF0 = this.vx * Math.sin(this.h) + this.vz * Math.cos(this.h)
    const drifting = grounded && input.brake && Math.abs(this.steer) > 0.35 && vF0 > 17
    if (grounded) {
      const turnK = Math.min(1, Math.abs(vF0) / 7) * Math.sign(vF0)
      const hiSpeed = Math.min(1, Math.abs(vF0) / MAX_ROAD)
      const turnRate = 2.4 - hiSpeed * 0.9
      const yaw = -this.steer * turnRate * turnK * (drifting ? 1.25 : 1)
      this.h += (yaw + this.spin) * dt
    } else {
      this.h += this.spin * dt
    }
    this.spin *= Math.exp(-3 * dt)

    // the world velocity stays put while the nose swings, so the difference is slide
    const nfx = Math.sin(this.h), nfz = Math.cos(this.h)
    const nrx = Math.cos(this.h), nrz = -Math.sin(this.h)
    let vF = this.vx * nfx + this.vz * nfz
    let vR = this.vx * nrx + this.vz * nrz

    if (grounded) {
      const speedK = Math.min(1, Math.abs(vF) / max)
      if (input.gas) vF += 27 * (1 - speedK * speedK * 0.92) * dt
      if (input.brake && !drifting) {
        if (vF > 1.5) vF -= 32 * dt
        else vF = Math.max(-REVERSE, vF - 18 * dt)
      }
      if (!input.gas && !input.brake) vF *= 1 - Math.min(1, dt * 0.55)
      if (vF > max) vF += (max - vF) * Math.min(1, dt * 2.5)
      const rollDrag = { road: 0.04, dirt: 0.12, grass: 0.3, water: 2.4 }[this.surface]
      vF *= 1 - Math.min(1, rollDrag * dt)
      // grip eats the slide. Powersliding lets it hang out.
      const grip = drifting ? 1.6 : { road: 9, dirt: 5, grass: 4, water: 2 }[this.surface]
      const lost = vR * (1 - Math.exp(-grip * dt))
      vR -= lost
      // most of the slide turns back into forward speed, which keeps drifts fast
      vF += Math.abs(lost) * (drifting ? 0.85 : 0.35) * Math.sign(vF || 1)
      if (drifting) vF -= 3 * dt
      this.drift = Math.abs(vR) > 5 && Math.abs(vF) > 14 ? this.drift + dt : 0
    } else {
      this.drift = 0
    }

    this.vx = nfx * vF + nrx * vR
    this.vz = nfz * vF + nrz * vR

    const pz = this.z
    this.x += this.vx * dt
    this.z += this.vz * dt

    // railroad crossings throw you in the air if you hit them hot
    if (grounded && (pz - RAIL_Z) * (this.z - RAIL_Z) <= 0 && Math.abs(this.vz) > 20) {
      this.vy = Math.min(13, Math.abs(this.vz) * 0.27)
      this.y = 0.01
      ev.push({ type: 'bump' })
    }

    if (this.y > 0) {
      this.vy -= 34 * dt
      this.y += this.vy * dt
      this.air += dt
      if (this.y <= 0) {
        this.y = 0
        this.vy = 0
        ev.push({ type: 'land', air: this.air })
        this.air = 0
      }
    }

    // two circles, nose and tail
    const circles = [1.45, -1.45]
    for (const off of circles) {
      const c = { x: this.x + nfx * off, z: this.z + nfz * off }
      const hit = col.resolveCircle(c, 1.35)
      if (!hit) continue
      this.x = c.x - nfx * off
      this.z = c.z - nfz * off
      const vn = this.vx * hit.nx + this.vz * hit.nz
      if (vn < 0) {
        this.vx -= 1.3 * vn * hit.nx
        this.vz -= 1.3 * vn * hit.nz
        this.vx *= 0.82
        this.vz *= 0.82
        // glancing hits on the nose swing the tail around
        const side = (hit.nx * nrx + hit.nz * nrz)
        this.spin += side * Math.sign(off) * Math.min(3, -vn * 0.12)
        if (-vn > 8) ev.push({ type: 'crash', impact: -vn, kind: hit.box.kind })
      }
    }

    // invisible fence at the edge of the county
    if (this.x < BOUNDS.minX) { this.x = BOUNDS.minX; this.vx = Math.abs(this.vx) * 0.3 }
    if (this.x > BOUNDS.maxX) { this.x = BOUNDS.maxX; this.vx = -Math.abs(this.vx) * 0.3 }
    if (this.z < BOUNDS.minZ) { this.z = BOUNDS.minZ; this.vz = Math.abs(this.vz) * 0.3 }
    if (this.z > BOUNDS.maxZ) { this.z = BOUNDS.maxZ; this.vz = -Math.abs(this.vz) * 0.3 }

    // body roll and pitch for feel
    const latA = -this.steer * Math.min(1, Math.abs(vF) / 30)
    this.roll += (latA * 0.09 - this.roll) * Math.min(1, dt * 6)
    const pitchT = input.brake && vF > 2 ? 0.05 : input.gas ? -0.03 : 0
    this.pitch += (pitchT - this.pitch) * Math.min(1, dt * 5)

    this.mesh.position.set(this.x, this.y + (this.inWater ? -0.5 : 0), this.z)
    this.mesh.rotation.set(this.pitch + (this.y > 0 ? -this.vy * 0.012 : 0), this.h, this.roll, 'YXZ')
    return ev
  }

  // shove the cab, used for traffic and train hits
  bump(nx, nz, strength, spin) {
    this.vx += nx * strength
    this.vz += nz * strength
    this.spin += spin
  }
}
