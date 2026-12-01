// Static obstacles live in a spatial hash of axis aligned boxes.
const CELL = 32

export class Colliders {
  constructor() {
    this.boxes = []
    this.cells = new Map()
    this.stamp = 0
  }

  add(minX, minZ, maxX, maxZ, kind = 'wall') {
    const b = { minX, minZ, maxX, maxZ, kind, mark: 0 }
    this.boxes.push(b)
    for (let cx = Math.floor(minX / CELL); cx <= Math.floor(maxX / CELL); cx++) {
      for (let cz = Math.floor(minZ / CELL); cz <= Math.floor(maxZ / CELL); cz++) {
        const k = cx * 100003 + cz
        let arr = this.cells.get(k)
        if (!arr) this.cells.set(k, (arr = []))
        arr.push(b)
      }
    }
    return b
  }

  addCentered(x, z, w, d, kind) {
    return this.add(x - w / 2, z - d / 2, x + w / 2, z + d / 2, kind)
  }

  query(minX, minZ, maxX, maxZ, cb) {
    this.stamp++
    for (let cx = Math.floor(minX / CELL); cx <= Math.floor(maxX / CELL); cx++) {
      for (let cz = Math.floor(minZ / CELL); cz <= Math.floor(maxZ / CELL); cz++) {
        const arr = this.cells.get(cx * 100003 + cz)
        if (!arr) continue
        for (const b of arr) {
          if (b.mark === this.stamp) continue
          b.mark = this.stamp
          if (b.maxX < minX || b.minX > maxX || b.maxZ < minZ || b.minZ > maxZ) continue
          cb(b)
        }
      }
    }
  }

  overlaps(minX, minZ, maxX, maxZ) {
    let hit = false
    this.query(minX, minZ, maxX, maxZ, () => { hit = true })
    return hit
  }

  // Push a circle out of every box it touches. Returns the strongest contact normal.
  resolveCircle(p, r) {
    let best = null
    this.query(p.x - r, p.z - r, p.x + r, p.z + r, (b) => {
      const c = pushCircleBox(p, r, b)
      if (c && (!best || c.depth > best.depth)) best = { ...c, box: b }
    })
    return best
  }
}

export function pushCircleBox(p, r, b) {
  const cx = Math.max(b.minX, Math.min(b.maxX, p.x))
  const cz = Math.max(b.minZ, Math.min(b.maxZ, p.z))
  let dx = p.x - cx, dz = p.z - cz
  const d2 = dx * dx + dz * dz
  if (d2 > r * r) return null
  let nx, nz, depth
  if (d2 > 1e-6) {
    const d = Math.sqrt(d2)
    nx = dx / d; nz = dz / d
    depth = r - d
  } else {
    // center is inside, leave by the nearest face
    const l = p.x - b.minX, rr = b.maxX - p.x, t = p.z - b.minZ, bb = b.maxZ - p.z
    const m = Math.min(l, rr, t, bb)
    if (m === l) { nx = -1; nz = 0 } else if (m === rr) { nx = 1; nz = 0 } else if (m === t) { nx = 0; nz = -1 } else { nx = 0; nz = 1 }
    depth = m + r
  }
  p.x += nx * depth
  p.z += nz * depth
  return { nx, nz, depth }
}
