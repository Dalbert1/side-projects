import * as THREE from 'three'
import { NODES, EDGES, RAIL_Z, RAIL_X, speedFor } from './map.js'
import { makePickup, makeSemi, makeLoco, makeHopper } from './vehicles.js'

const PICKUP_COLORS = ['#e8e8e8', '#202020', '#7a1f1f', '#2f4f7a', '#a8a8a8', '#c9c2b0', '#3f5a3a', '#b05a20', '#ffffff']
const LANE = { hwy: 5.2, art: 3.3, res: 2.2, dirt: 1.8 }
const N_CARS = 34
const NEAR = 380

export class Traffic {
  constructor(scene, world) {
    this.scene = scene
    this.world = world
    this.cars = []
    for (let i = 0; i < N_CARS; i++) {
      const semi = i % 5 === 0
      const mesh = semi
        ? makeSemi(['#7a1f1f', '#1f3f7a', '#e8e8e8', '#222', '#b8862a'][i % 5], ['box', 'tank', 'flat'][i % 3])
        : makePickup(PICKUP_COLORS[i % PICKUP_COLORS.length], { rack: i % 3 === 0, beacon: i % 7 === 0 })
      scene.add(mesh)
      this.cars.push({ mesh, semi, r: mesh.userData.radius, len: mesh.userData.len, edge: 0, dir: 1, s: 0, speed: 0, target: 10, stun: 0, kx: 0, kz: 0, h: 0, x: 0, z: 0, lastNear: -9, honk: 0, alive: false })
    }
    // the train
    this.train = { x: RAIL_X[0] - 400, dir: 1, speed: 17, wait: 6, cars: [] }
    const loco = makeLoco()
    loco.rotation.y = Math.PI / 2
    scene.add(loco)
    this.train.cars.push(loco)
    const hopperColors = ['#7a3a2a', '#8a8a80', '#5a4a3a', '#6a2a20']
    for (let i = 0; i < 16; i++) {
      const c = makeHopper(hopperColors[i % 4])
      c.rotation.y = Math.PI / 2
      scene.add(c)
      this.train.cars.push(c)
    }
    this.trainLen = this.train.cars.length * 17
  }

  spawn(c, px, pz, first) {
    // pick a random edge near the player, but not right on top of them
    for (let tries = 0; tries < 40; tries++) {
      const ei = Math.floor(Math.random() * EDGES.length)
      const e = EDGES[ei]
      if (e.road.kind === 'dirt') continue
      if (c.semi && e.road.kind === 'res') continue
      const A = NODES[e.a], Bn = NODES[e.b]
      const mx = (A.x + Bn.x) / 2, mz = (A.z + Bn.z) / 2
      const d = Math.hypot(mx - px, mz - pz)
      if (d > NEAR * 0.95 || (!first && d < 150) || (first && d < 30)) continue
      c.edge = ei
      c.dir = Math.random() < 0.5 ? 1 : -1
      c.s = Math.random() * e.len
      c.target = speedFor[e.road.kind] * (0.85 + Math.random() * 0.3) * (c.semi ? 0.85 : 1)
      c.speed = c.target
      c.stun = 0
      c.kx = c.kz = 0
      c.alive = true
      c.lane = e.road.kind === 'hwy' && Math.random() < 0.5 ? LANE.hwy + 3.6 : LANE[e.road.kind]
      this.place(c, 1)
      return
    }
    c.alive = false
    c.mesh.visible = false
  }

  place(c, snap) {
    const e = EDGES[c.edge]
    const from = NODES[c.dir > 0 ? e.a : e.b], to = NODES[c.dir > 0 ? e.b : e.a]
    const dx = (to.x - from.x) / e.len, dz = (to.z - from.z) / e.len
    // drive on the right: right of forward (dx,dz) is (-dz, dx)
    const lx = -dz * c.lane, lz = dx * c.lane
    c.x = from.x + dx * c.s + lx + c.kx
    c.z = from.z + dz * c.s + lz + c.kz
    const th = Math.atan2(dx, dz)
    if (snap) c.h = th
    else {
      let d = th - c.h
      while (d > Math.PI) d -= Math.PI * 2
      while (d < -Math.PI) d += Math.PI * 2
      c.h += d * 0.2
    }
    c.fx = dx; c.fz = dz
    c.mesh.position.set(c.x, 0, c.z)
    c.mesh.rotation.y = c.h + (c.stun > 0 ? Math.sin(c.stun * 9) * 0.15 : 0)
    c.mesh.visible = true
  }

  // choose where to go at an intersection
  nextEdge(c, node) {
    const cur = EDGES[c.edge]
    const opts = NODES[node].edges.filter((ei) => ei !== c.edge && EDGES[ei].road.kind !== 'dirt' && !(c.semi && EDGES[ei].road.kind === 'res'))
    if (!opts.length) return { edge: c.edge, dir: -c.dir } // dead end, turn around
    const straight = opts.find((ei) => EDGES[ei].road === cur.road)
    const ei = straight !== undefined && Math.random() < 0.6 ? straight : opts[Math.floor(Math.random() * opts.length)]
    const e = EDGES[ei]
    return { edge: ei, dir: e.a === node ? 1 : -1 }
  }

  update(dt, cab, t) {
    const out = []
    const px = cab.x, pz = cab.z
    // ---- train
    const tr = this.train
    if (tr.wait > 0) {
      tr.wait -= dt
    } else {
      tr.x += tr.dir * tr.speed * dt
      const end = tr.dir > 0 ? RAIL_X[1] + this.trainLen : RAIL_X[0] - this.trainLen
      if ((tr.dir > 0 && tr.x > end) || (tr.dir < 0 && tr.x < end)) {
        tr.dir = -tr.dir
        tr.wait = 14 + Math.random() * 14
      }
    }
    const headX = tr.x
    const tailX = tr.x - tr.dir * this.trainLen
    tr.cars.forEach((m, i) => {
      m.position.set(tr.x - tr.dir * (8.5 + i * 17), 0, RAIL_Z)
      m.rotation.y = tr.dir > 0 ? Math.PI / 2 : -Math.PI / 2
    })
    const tMin = Math.min(headX, tailX), tMax = Math.max(headX, tailX)
    for (const c of this.world.crossings) {
      const ahead = tr.dir > 0 ? c.x - headX : headX - c.x
      c.down = tr.wait <= 0 && ((c.x > tMin - 4 && c.x < tMax + 4) || (ahead > 0 && ahead < 170))
    }
    // train vs cab
    if (cab.x > tMin - 1.5 && cab.x < tMax + 1.5 && Math.abs(cab.z - RAIL_Z) < 3.4 && cab.y < 5) {
      const side = cab.z < RAIL_Z ? -1 : 1
      cab.z = RAIL_Z + side * 3.45
      cab.vz = side * Math.max(18, Math.abs(cab.vz) * 0.6)
      cab.vx += tr.dir * tr.speed * 1.2
      cab.spin += side * 2.5
      out.push({ type: 'train' })
    }
    this.trainNear = Math.abs(cab.z - RAIL_Z) < 60 && cab.x > tMin - 120 && cab.x < tMax + 120 && tr.wait <= 0
    this.trainSpan = [tMin, tMax]

    // ---- cars
    for (const c of this.cars) {
      if (!c.alive || Math.hypot(c.x - px, c.z - pz) > NEAR * 1.15) {
        this.spawn(c, px, pz, !c.alive && t < 1)
        if (!c.alive) continue
      }
      const e = EDGES[c.edge]
      // slow for the cab or a car ahead, and for crossing arms
      let want = c.target
      const ax = c.x + c.fx * 9, az = c.z + c.fz * 9
      if (Math.hypot(ax - px, az - pz) < 7) { want = 0; c.honk -= dt }
      for (const o of this.cars) {
        if (o === c || !o.alive) continue
        if (o.fx * c.fx + o.fz * c.fz < 0.6) continue // only queue behind cars going our way
        const dx = o.x - c.x, dz = o.z - c.z
        const along = dx * c.fx + dz * c.fz
        if (along > 0 && along < c.len / 2 + o.len / 2 + 6 && Math.abs(dx * -c.fz + dz * c.fx) < 2.2) { want = Math.min(want, o.speed * 0.8); break }
      }
      if (e.road.axis === 'z') {
        const toRail = (RAIL_Z - c.z) * c.fz
        if (toRail > 4 && toRail < 22) {
          const cr = this.world.crossings.find((k) => Math.abs(k.x - (c.x - (-c.fz * c.lane))) < 2)
          if (cr && cr.down) want = 0
        }
      }
      if (c.stun > 0) {
        c.stun -= dt
        want = 0
        c.kx *= Math.exp(-1.5 * dt)
        c.kz *= Math.exp(-1.5 * dt)
      }
      c.speed += Math.sign(want - c.speed) * Math.min(Math.abs(want - c.speed), (want < c.speed ? 30 : 10) * dt)
      c.s += c.speed * dt
      if (c.s > e.len) {
        const node = c.dir > 0 ? e.b : e.a
        const nx = this.nextEdge(c, node)
        c.s -= e.len
        c.edge = nx.edge
        c.dir = nx.dir
        const ne = EDGES[c.edge]
        c.target = speedFor[ne.road.kind] * (0.85 + Math.random() * 0.3) * (c.semi ? 0.85 : 1)
        c.lane = ne.road.kind === 'hwy' ? (c.lane > LANE.hwy + 1 ? LANE.hwy + 3.6 : LANE.hwy) : LANE[ne.road.kind]
        if (c.s > ne.len) c.s = ne.len * 0.5
      }
      this.place(c, false)

      // ---- cab contact
      const dx = cab.x - c.x, dz = cab.z - c.z
      // treat long rigs as a capsule along their heading
      const along = Math.max(-c.len / 2 + c.r, Math.min(c.len / 2 - c.r, dx * c.fx + dz * c.fz))
      const qx = c.x + c.fx * along, qz = c.z + c.fz * along
      const ddx = cab.x - qx, ddz = cab.z - qz
      const d = Math.hypot(ddx, ddz)
      const minD = c.r + 1.7
      if (d < minD && cab.y < 3) {
        const nx = ddx / (d || 1), nz = ddz / (d || 1)
        cab.x = qx + nx * minD
        cab.z = qz + nz * minD
        const rvx = cab.vx - c.fx * c.speed, rvz = cab.vz - c.fz * c.speed
        const vn = rvx * nx + rvz * nz
        if (vn < 0) {
          const k = c.semi ? 1.5 : 1.15
          cab.vx -= k * vn * nx
          cab.vz -= k * vn * nz
          cab.spin += (Math.random() - 0.5) * Math.min(4, -vn * 0.2)
          if (!c.semi) { c.kx -= nx * Math.min(8, -vn * 0.35); c.kz -= nz * Math.min(8, -vn * 0.35) }
          c.stun = 2.2
          if (-vn > 6) out.push({ type: 'crash', impact: -vn, kind: c.semi ? 'semi' : 'pickup' })
        }
      } else if (d < minD + 3.2 && cab.speed > 22 && t - c.lastNear > 3 && c.stun <= 0) {
        c.lastNear = t
        c.nearPending = true
      } else if (c.nearPending && d > minD + 5) {
        c.nearPending = false
        if (c.stun <= 0) out.push({ type: 'near' })
      }
    }
    return out
  }

  // positions for the minimap
  dots() {
    return this.cars.filter((c) => c.alive).map((c) => [c.x, c.z, c.semi])
  }
}
