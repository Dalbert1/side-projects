import { ROADS, BARS, LAKE, RAIL_Z, RAIL_X, BOUNDS, NODES, streetName, edgeBetween, toWorld } from './map.js'

const $ = (id) => document.getElementById(id)
const MS = 0.5 // minimap pixels per world unit in the baked map

export class Hud {
  constructor() {
    this.el = {
      hud: $('hud'), clock: $('clock'), cash: $('cash'), arrow: $('arrow'), instr: $('instr'), dest: $('dest'),
      fare: $('fare'), fareWho: $('fare-who'), fareFill: $('fare-fill'), fareTips: $('fare-tips'), qFill: $('q-fill'),
      popups: $('popups'), toast: $('toast'), bubble: $('bubble'), bubbleWho: $('bubble-who'), bubbleText: $('bubble-text'),
      delivered: $('delivered'), street: $('street-name'), mph: $('mph'), mini: $('minimap'),
    }
    this.mctx = this.el.mini.getContext('2d')
    this.bakeMap()
    this.bubbleT = 0
    this.toastT = 0
    this.delivT = 0
    this.last = {}
  }

  bakeMap() {
    const W = Math.ceil((BOUNDS.maxX - BOUNDS.minX + 200) * MS)
    const H = Math.ceil((BOUNDS.maxZ - BOUNDS.minZ + 200) * MS)
    const c = document.createElement('canvas')
    c.width = W
    c.height = H
    const g = c.getContext('2d')
    this.ox = BOUNDS.minX - 100
    this.oz = BOUNDS.minZ - 100
    g.fillStyle = '#4a3624'
    g.fillRect(0, 0, W, H)
    const P = (x, z) => [(x - this.ox) * MS, (z - this.oz) * MS]
    // lake
    g.fillStyle = '#3a6a9a'
    g.beginPath()
    const [lx, lz] = P(LAKE.x, LAKE.z)
    g.ellipse(lx, lz, LAKE.rx * MS, LAKE.rz * MS, 0, 0, Math.PI * 2)
    g.fill()
    // rail
    g.strokeStyle = '#2a1a10'
    g.lineWidth = 3
    g.setLineDash([4, 3])
    g.beginPath()
    g.moveTo(...P(RAIL_X[0], RAIL_Z))
    g.lineTo(...P(RAIL_X[1], RAIL_Z))
    g.stroke()
    g.setLineDash([])
    const order = ['dirt', 'res', 'art', 'hwy']
    const col = { dirt: '#9c5a34', res: '#8a8478', art: '#d8d0bc', hwy: '#f2c94c' }
    for (const k of order) {
      g.strokeStyle = col[k]
      for (const rd of ROADS) {
        if (rd.kind !== k) continue
        g.lineWidth = Math.max(2, rd.w * MS * (k === 'res' ? 0.9 : 1.1))
        g.beginPath()
        g.moveTo(...P(rd.a[0], rd.a[1]))
        g.lineTo(...P(rd.b[0], rd.b[1]))
        g.stroke()
      }
    }
    this.map = c
    this.P = P
  }

  show(on) { this.el.hud.classList.toggle('hidden', !on) }

  toast(text, sec = 3) {
    this.el.toast.textContent = text
    this.el.toast.classList.remove('hidden')
    this.toastT = sec
  }

  popup(text, cls = '') {
    const d = document.createElement('div')
    d.className = 'pop ' + cls
    d.textContent = text
    this.el.popups.appendChild(d)
    while (this.el.popups.children.length > 3) this.el.popups.firstChild.remove()
    setTimeout(() => d.remove(), 1350)
  }

  bubble(text, who) {
    this.el.bubbleWho.textContent = who + ':'
    this.el.bubbleText.textContent = text
    this.el.bubble.classList.remove('hidden')
    // restart the pop animation
    this.el.bubble.style.animation = 'none'
    void this.el.bubble.offsetWidth
    this.el.bubble.style.animation = ''
    this.bubbleT = Math.max(2.6, text.length * 0.07)
  }

  fare(ride) {
    this.ride = ride
    this.el.fare.classList.toggle('hidden', !ride)
    this.el.arrow.classList.toggle('ride', !!ride)
    if (ride) this.el.fareWho.innerHTML = `<b>${ride.p.name}</b> the ${ride.p.job.toLowerCase()} &rarr; <b>${ride.bar.name}</b>`
  }

  delivered(rating, base, tips, bonus, barName) {
    const d = this.el.delivered
    d.innerHTML = `<div class="rt">${rating}</div><div class="bar-name">Dropped at ${barName}</div>
      <div class="ln"><span>Fare</span><span>$${base}</span></div>
      <div class="ln"><span>Tips</span><span>$${tips}</span></div>
      <div class="ln"><span>Clock</span><span>+${bonus} sec</span></div>`
    d.classList.remove('hidden')
    this.delivT = 2.4
  }

  shake(k) {
    if (k < 0.3) return
    this.el.hud.classList.remove('shake')
    void this.el.hud.offsetWidth
    this.el.hud.classList.add('shake')
    if (navigator.vibrate) try { navigator.vibrate(Math.round(40 + k * 80)) } catch (e) { /* ignore */ }
  }

  gameOver(s) {
    this.show(false)
    const rows = [
      ['Fares hauled', s.fares], ['Tips', '$' + s.tips], ['Best combo', 'x' + s.combo],
      ['Miles driven', s.miles.toFixed(1)], ['Fender benders', s.crashes], ['Back seat incidents', s.pukes],
    ]
    $('r-rows').innerHTML = rows.map(([a, b]) => `<div class="r-row"><span>${a}</span><span>${b}</span></div>`).join('')
    $('r-total').textContent = '$' + s.cash
    $('r-best').textContent = s.isBest ? 'NEW BEST SHIFT!' : 'Best shift $' + s.best
    $('over').classList.remove('hidden')
  }

  // ---------------------------------------------------------------- per frame
  update(dt, game, cab) {
    const e = this.el
    const clock = Math.max(0, Math.ceil(game.clock))
    if (clock !== this.last.clock) {
      e.clock.textContent = clock
      e.clock.classList.toggle('low', clock <= 10)
      this.last.clock = clock
    }
    if (game.cash !== this.last.cash) { e.cash.textContent = '$' + game.cash; this.last.cash = game.cash }
    const mph = Math.round(cab.speed * 2.1)
    if (mph !== this.last.mph) { e.mph.textContent = mph + ' MPH'; this.last.mph = mph }
    const sn = cab.road ? streetName(cab.road.road, cab.road.x, cab.road.z) : cab.inWater ? 'Elk City Lake' : 'Off road'
    if (sn !== this.last.sn) { e.street.textContent = sn; this.last.sn = sn }

    if (this.bubbleT > 0) { this.bubbleT -= dt; if (this.bubbleT <= 0) e.bubble.classList.add('hidden') }
    if (this.toastT > 0) { this.toastT -= dt; if (this.toastT <= 0) e.toast.classList.add('hidden') }
    if (this.delivT > 0) { this.delivT -= dt; if (this.delivT <= 0) e.delivered.classList.add('hidden') }

    const r = game.ride
    if (r) {
      const k = Math.max(0, r.left / r.fareTime)
      e.fareFill.style.width = (k * 100).toFixed(1) + '%'
      e.fareFill.style.background = k > 0.5 ? '#5cff7a' : k > 0.22 ? '#ffd23a' : '#ff4a3a'
      e.fareTips.textContent = 'Tips $' + r.tips
      e.qFill.style.width = Math.min(100, r.queasy).toFixed(0) + '%'
    }

    this.guide(game, cab)
    this.minimap(game, cab)
  }

  guide(game, cab) {
    const e = this.el
    const rt = game.route
    const fx = Math.sin(cab.h), fz = Math.cos(cab.h)
    const rx = -Math.cos(cab.h), rz = Math.sin(cab.h) // screen right
    let instr = '', dist = 0, ang = 0
    if (game.target) {
      // aim the arrow at a point a little way down the route
      let aim = game.target
      if (rt && rt.pts.length > 1) {
        let need = 45, px = cab.x, pz = cab.z
        aim = rt.pts[rt.pts.length - 1]
        for (let i = 1; i < rt.pts.length; i++) {
          const [qx, qz] = rt.pts[i]
          const seg = Math.hypot(qx - px, qz - pz)
          if (seg >= need) { aim = [px + (qx - px) * need / seg, pz + (qz - pz) * need / seg]; break }
          need -= seg
          px = qx; pz = qz
        }
        dist = 0
        for (let i = 1; i < rt.pts.length; i++) dist += Math.hypot(rt.pts[i][0] - rt.pts[i - 1][0], rt.pts[i][1] - rt.pts[i - 1][1])
        instr = this.nextTurn(rt, cab)
      } else {
        dist = Math.hypot(game.target[0] - cab.x, game.target[1] - cab.z)
      }
      const vx = aim[0] - cab.x, vz = aim[1] - cab.z
      ang = Math.atan2(vx * rx + vz * rz, vx * fx + vz * fz)
    }
    e.arrow.style.transform = `rotate(${ang.toFixed(3)}rad)`
    const near = game.target && Math.hypot(game.target[0] - cab.x, game.target[1] - cab.z) < 60
    if (game.ride) {
      if (near) instr = 'PULL IN AND STOP'
      e.dest.textContent = `${game.ride.bar.name} · ${game.ride.bar.addr} · ${Math.round(dist / 10) * 10} yd`
    } else {
      if (near) instr = 'STOP IN THE BEAM'
      e.dest.textContent = game.target ? `Nearest fare · ${Math.round(dist / 10) * 10} yd` : ''
      if (!instr) instr = 'Find a fare'
    }
    if (instr !== this.last.instr) {
      const [main, sub] = instr.split('|')
      e.instr.textContent = main
      if (sub) {
        const sm = document.createElement('small')
        sm.textContent = sub
        e.instr.appendChild(sm)
      }
      this.last.instr = instr
    }
  }

  nextTurn(rt, cab) {
    const nodes = rt.nodes
    if (!nodes.length) return ''
    const n0 = NODES[nodes[0]]
    const fx = Math.sin(cab.h), fz = Math.cos(cab.h)
    const tx = n0.x - cab.x, tz = n0.z - cab.z
    const d0 = Math.hypot(tx, tz)
    if (d0 > 12 && (tx * fx + tz * fz) / d0 < -0.5) return 'TURN AROUND'
    // walk the path, find the first real turn
    let px = cab.x, pz = cab.z
    let inX = tx / (d0 || 1), inZ = tz / (d0 || 1)
    if (d0 < 12) { inX = fx; inZ = fz }
    let acc = d0
    for (let i = 0; i < nodes.length - 1; i++) {
      const a = NODES[nodes[i]], b = NODES[nodes[i + 1]]
      const ox = b.x - a.x, oz = b.z - a.z
      const L = Math.hypot(ox, oz) || 1
      const outX = ox / L, outZ = oz / L
      const cross = inX * outZ - inZ * outX
      const dot = inX * outX + inZ * outZ
      if (dot < 0.7) {
        const e = edgeBetween(nodes[i], nodes[i + 1])
        const name = e ? streetName(e.road, (a.x + b.x) / 2, (a.z + b.z) / 2) : ''
        const yd = Math.round(acc / 10) * 10
        if (dot < -0.7) return 'TURN AROUND' + (yd > 30 ? `|in ${yd} yd` : '')
        const dir = cross > 0 ? 'RIGHT' : 'LEFT'
        return `${dir} on ${name}` + (yd > 30 ? `|in ${yd} yd` : '')
      }
      inX = outX; inZ = outZ
      acc += L
      px = b.x; pz = b.z
    }
    return 'STRAIGHT AHEAD'
  }

  minimap(game, cab) {
    const g = this.mctx
    const S = 240, R = S / 2
    const zoom = 0.45 / MS // canvas pixels per baked pixel
    g.save()
    g.clearRect(0, 0, S, S)
    g.beginPath()
    g.arc(R, R, R, 0, Math.PI * 2)
    g.clip()
    g.fillStyle = '#4a3624'
    g.fillRect(0, 0, S, S)
    g.translate(R, R + 30)
    g.rotate(cab.h + Math.PI) // heading up
    g.scale(zoom, zoom)
    const [cx, cz] = this.P(cab.x, cab.z)
    g.translate(-cx, -cz)
    g.drawImage(this.map, 0, 0)
    // route
    if (game.route) {
      g.strokeStyle = game.ride ? '#ff5a3c' : '#f2c94c'
      g.lineWidth = 7
      g.lineJoin = 'round'
      g.beginPath()
      game.route.pts.forEach((p, i) => { const [x, y] = this.P(p[0], p[1]); i ? g.lineTo(x, y) : g.moveTo(x, y) })
      g.stroke()
    }
    // train
    const tr = game.traffic.trainSpan
    if (tr) {
      g.strokeStyle = '#ff8a2a'
      g.lineWidth = 8
      g.beginPath()
      g.moveTo(...this.P(tr[0], RAIL_Z))
      g.lineTo(...this.P(tr[1], RAIL_Z))
      g.stroke()
    }
    // traffic
    g.fillStyle = '#c8c8c8'
    for (const [x, z] of game.traffic.dots()) { const [px, py] = this.P(x, z); g.fillRect(px - 3, py - 3, 6, 6) }
    // fares
    const colors = { short: '#5cff7a', mid: '#ffd23a', long: '#ff4a3a' }
    for (const w of game.waiting) {
      const [px, py] = this.P(w.x, w.z)
      g.fillStyle = colors[w.cls]
      g.beginPath(); g.arc(px, py, 9, 0, Math.PI * 2); g.fill()
      g.strokeStyle = '#000'; g.lineWidth = 2; g.stroke()
    }
    // bars
    for (const b of BARS) {
      const [bx, bz] = toWorld(b.zone)
      const [px, py] = this.P(bx, bz)
      const active = game.ride && game.ride.bar === b
      g.fillStyle = active ? b.color : 'rgba(255,255,255,0.55)'
      g.beginPath(); g.arc(px, py, active ? 16 : 9, 0, Math.PI * 2); g.fill()
      g.strokeStyle = '#2b1a0e'; g.lineWidth = 3; g.stroke()
    }
    g.restore()
    // cab marker at the center
    g.save()
    g.translate(R, R + 30)
    g.fillStyle = '#f2b519'
    g.strokeStyle = '#000'
    g.lineWidth = 2
    g.beginPath()
    g.moveTo(0, -12); g.lineTo(9, 9); g.lineTo(0, 4); g.lineTo(-9, 9); g.closePath()
    g.fill(); g.stroke()
    g.restore()
    // off-screen destination pip on the rim
    if (game.target) {
      const fx = Math.sin(cab.h), fz = Math.cos(cab.h)
      const rx = -Math.cos(cab.h), rz = Math.sin(cab.h)
      const vx = game.target[0] - cab.x, vz = game.target[1] - cab.z
      const sx = (vx * rx + vz * rz) * MS * zoom, sy = -(vx * fx + vz * fz) * MS * zoom
      const d = Math.hypot(sx, sy + 30)
      if (d > R - 10) {
        const a = Math.atan2(sy + 30, sx)
        g.fillStyle = game.ride ? game.ride.bar.color : '#5cff7a'
        g.beginPath()
        g.arc(R + Math.cos(a) * (R - 12), R + Math.sin(a) * (R - 12), 9, 0, Math.PI * 2)
        g.fill()
      }
    }
  }
}
