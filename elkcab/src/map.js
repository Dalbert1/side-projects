// Elk City, Oklahoma, squeezed down to arcade size.
// Coordinates are in "blocks" from Main St (x) and Broadway (z), the same way
// Elk City addresses count: 100 numbers per block. x grows east, z grows south.
// 2801 E Hwy 66 sits about 28 blocks east of Main, 514 N Van Buren about 5 north.

export const B = 40 // world units per block

const ROAD_W = { hwy: 22, art: 13, res: 9, dirt: 8, lot: 8 }

// West side lettered avenues and east side presidents, counting out from Main.
const WEST_AVES = ['A Ave', 'B Ave', 'C Ave', 'D Ave', 'E Ave', 'F Ave', 'G Ave', 'H Ave', 'I Ave']
const EAST_AVES = ['Washington Ave', 'Adams Ave', 'Jefferson Ave', 'Madison Ave', 'Monroe Ave', 'Jackson Ave']

const ord = (n) => {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return n + (s[(v - 20) % 10] || s[v] || s[0])
}

// Each road: name, kind, axis 'x' (runs east-west, fixed z) or 'z' (runs north-south, fixed x),
// at = fixed coordinate in blocks, from/to = span in blocks.
// dir: prefix N/S (for z roads) or W/E (for x roads) based on which side of the origin.
const R = []
function road(name, kind, axis, at, from, to, dir = true) {
  R.push({ name, kind, axis, at, from, to, dir })
}

// ---- Interstate and big arterials
road('I-40', 'hwy', 'x', 24, -38, 38, false)
road('Country Club Blvd', 'art', 'x', -12, -31, 22)
road('Broadway Ave', 'art', 'x', 0, -31, 24)
road('3rd St (Route 66)', 'art', 'x', 3, -36, 7)
road('E Hwy 66', 'art', 'x', 3, 7, 36, false)
road('7th St', 'art', 'x', 7, -20, 31)
road('20th St', 'art', 'x', 20, -30, 30)
road('Meadow Ridge Dr', 'res', 'x', 22, 0, 5, false)

road('Merritt Rd', 'art', 'z', -30, -16, 24, false)
road('Pioneer Rd', 'art', 'z', -20, -14, 24, false)
road('Randall Ave', 'art', 'z', -10, -14, 22)
road('Main St (Hwy 6)', 'art', 'z', 0, -18, 24)
road('Van Buren Ave', 'art', 'z', 7, -10, 20)
road('Exit 40 Rd', 'art', 'z', 24, -2, 24, false)
road('Hwy 34 (Exit 41)', 'art', 'z', 30, -14, 24, false)

// ---- Town grid
for (let x = -12; x <= 12; x++) {
  if (x === -10 || x === 0 || x === 7 || x === 8) continue
  let name = 'Side street'
  if (x < 0 && x >= -9) name = WEST_AVES[-x - 1]
  if (x > 0 && x <= 6) name = EAST_AVES[x - 1]
  road(name, 'res', 'z', x, -9, 10)
}
for (let z = -9; z <= 10; z++) {
  if (z === 0 || z === 3 || z === 7) continue
  const name = z > 0 ? ord(z) + ' St' : 'Side street'
  road(name, 'res', 'x', z, -12, 12)
}
// Sparser south side between 10th and 20th
for (const z of [12, 14, 16, 18]) road(ord(z) + ' St', 'res', 'x', z, -10, 10)
for (const x of [-8, -6, -4, -2, 2, 4, 6]) {
  const name = x < 0 ? WEST_AVES[-x - 1] : EAST_AVES[x - 1]
  road(name, 'res', 'z', x, 10, 20)
}

// ---- Red dirt lease roads out to the rigs and man camps
road('Lease road', 'dirt', 'x', -14, 0, 4, false) // drilling rig off N Main
road('Lease road', 'dirt', 'z', -24, -16, -12, false) // pumper's lease off Country Club
road('Lease road', 'dirt', 'x', 10, -36, -30, false) // man camp off Merritt
road('Lease road', 'dirt', 'x', -12, 22, 27, false) // wind farm road
road('Lease road', 'dirt', 'x', -10, -24, -20, false) // pumpjacks off Pioneer

export const ROADS = R.map((r, i) => {
  const w = ROAD_W[r.kind]
  const a = r.axis === 'x' ? [r.from * B, r.at * B] : [r.at * B, r.from * B]
  const b = r.axis === 'x' ? [r.to * B, r.at * B] : [r.at * B, r.to * B]
  return { ...r, id: i, w, a, b }
})

export function streetName(rd, x, z) {
  if (!rd.dir) return rd.name
  if (rd.axis === 'z') return (z < 0 ? 'N ' : 'S ') + rd.name
  return (x < 0 ? 'W ' : 'E ') + rd.name
}

export const speedFor = { hwy: 30, art: 19, res: 11, dirt: 9, lot: 8 }

// ---- Bars. These are the destinations.
// zone = drop-off spot (blocks), build = building center and size in units, face = side facing road
export const BARS = [
  {
    id: 'palace', name: 'Country Palace', short: 'Country Palace', addr: '2801 E Hwy 66',
    zone: [28, 2.35], build: { x: 28, z: 1.25, w: 46, d: 26, h: 11 },
    sign: ['COUNTRY', 'PALACE'], color: '#ffcf4a', glow: '#ff9d2e', weight: 0.36, style: 'palace',
  },
  {
    id: 'longhorn', name: 'The Longhorn', short: 'Longhorn', addr: '514 N Van Buren',
    zone: [7.66, -5.5], build: { x: 8.45, z: -5.5, w: 22, d: 22, h: 8 },
    sign: ['THE', 'LONGHORN'], color: '#ff5a3c', glow: '#ff2d55', weight: 0.36, style: 'longhorn',
  },
  {
    id: 'reds', name: "Knucklehead Red's Saloon", short: "Knucklehead Red's", addr: '2417 W Broadway',
    zone: [-24.17, 0.6], build: { x: -24.17, z: 1.25, w: 30, d: 18, h: 9 },
    sign: ['KNUCKLEHEAD', "RED'S"], color: '#ff3b30', glow: '#ff3b30', weight: 0.14, style: 'saloon',
  },
  {
    id: 'payzone', name: 'Payzone Lounge', short: 'Payzone', addr: '101 Meadow Ridge Dr',
    zone: [3.2, 22.55], build: { x: 3.2, z: 23.2, w: 34, d: 16, h: 14 },
    sign: ['PAYZONE', 'LOUNGE'], color: '#5ad8ff', glow: '#3b9bff', weight: 0.14, style: 'hotel',
  },
]

// ---- Where the roughnecks wait for a ride
export const SPOTS = [
  { name: 'Motel row, Exit 38', at: [-0.4, 22.6] },
  { name: 'Truck stop, Exit 41', at: [30.45, 21.5] },
  { name: 'Man camp, Merritt Rd', at: [-34, 10.3] },
  { name: 'Man camp, E 20th St', at: [18, 20.4] },
  { name: 'Drilling rig, N Main', at: [3.6, -14] },
  { name: "Pumper's lease", at: [-24.35, -15.6] },
  { name: 'Pipe yard, E 7th St', at: [14, 7.4] },
  { name: 'Frac sand yard, 20th St', at: [-8, 20.4] },
  { name: 'Route 66 Museum', at: [-27, 3.45] },
  { name: 'Casa Grande, 3rd & Main', at: [0.6, 3.4] },
  { name: 'Downtown Broadway', at: [-2.5, 0.38] },
  { name: 'Ackley Park, Elk City Lake', at: [-19.55, 12.5] },
  { name: 'Washateria on 3rd', at: [-6.5, 3.4] },
  { name: 'Water tower', at: [-5.5, -4.6] },
  { name: 'Great Plains Medical Center', at: [-17, 2.4] },
  { name: 'Big box lot, E Hwy 66', at: [19, 3.45] },
  { name: 'Pumpjacks off Pioneer', at: [-23.5, -10] },
  { name: 'Wind farm road', at: [26.6, -12] },
  { name: 'Elk City Golf Course', at: [-14, -11.6] },
  { name: 'Grain elevator', at: [3.45, 3.62] },
]

// ---- Landmarks the world builder places
export const LAKE = { x: -15.5 * B, z: 13.5 * B, rx: 3.2 * B, rz: 2.1 * B }
export const RAIL_Z = 4.5 * B
export const RAIL_X = [-38 * B, 38 * B]
export const BOUNDS = { minX: -37 * B, maxX: 37 * B, minZ: -19 * B, maxZ: 27 * B }

// ---------------------------------------------------------------------------
// Road graph: nodes at every intersection and road end, edges between them.
// ---------------------------------------------------------------------------
export const NODES = [] // {x, z, edges: [edgeIdx]}
export const EDGES = [] // {a, b, road, len}
const nodeKey = new Map()
function getNode(x, z) {
  const k = Math.round(x) + ',' + Math.round(z)
  let n = nodeKey.get(k)
  if (n === undefined) {
    n = NODES.length
    nodeKey.set(k, n)
    NODES.push({ x, z, edges: [] })
  }
  return n
}

{
  for (const rd of ROADS) {
    const pts = [rd.axis === 'x' ? rd.a[0] : rd.a[1], rd.axis === 'x' ? rd.b[0] : rd.b[1]]
    const fixed = rd.axis === 'x' ? rd.a[1] : rd.a[0]
    for (const o of ROADS) {
      if (o === rd) continue
      const oFixed = o.axis === 'x' ? o.a[1] : o.a[0]
      const oLo = o.axis === 'x' ? o.a[0] : o.a[1]
      const oHi = o.axis === 'x' ? o.b[0] : o.b[1]
      if (o.axis !== rd.axis) {
        // perpendicular: crossing point lies at oFixed along rd, needs fixed within o span
        if (fixed >= oLo - 0.5 && fixed <= oHi + 0.5 && oFixed >= pts[0] - 0.5 && oFixed <= pts[1] + 0.5) {
          pts.push(oFixed)
        }
      } else if (Math.abs(oFixed - fixed) < 0.5) {
        // collinear continuation (like 3rd St into E Hwy 66)
        for (const p of [oLo, oHi]) if (p > pts[0] && p < pts[1]) pts.push(p)
      }
    }
    const uniq = [...new Set(pts.map((p) => Math.round(p)))].sort((a, b) => a - b)
    for (let i = 0; i < uniq.length - 1; i++) {
      const p0 = uniq[i], p1 = uniq[i + 1]
      const A = rd.axis === 'x' ? getNode(p0, fixed) : getNode(fixed, p0)
      const Bn = rd.axis === 'x' ? getNode(p1, fixed) : getNode(fixed, p1)
      const e = EDGES.length
      EDGES.push({ a: A, b: Bn, road: rd, len: p1 - p0 })
      NODES[A].edges.push(e)
      NODES[Bn].edges.push(e)
    }
  }
}

// Nearest point on any road. Returns {road, x, z, dist, edge}
export function nearestRoad(x, z, kinds) {
  let best = null
  for (const rd of ROADS) {
    if (kinds && !kinds.includes(rd.kind)) continue
    let px, pz
    if (rd.axis === 'x') {
      px = Math.max(rd.a[0], Math.min(rd.b[0], x)); pz = rd.a[1]
    } else {
      px = rd.a[0]; pz = Math.max(rd.a[1], Math.min(rd.b[1], z))
    }
    const d = Math.hypot(px - x, pz - z)
    if (!best || d < best.dist) best = { road: rd, x: px, z: pz, dist: d }
  }
  return best
}

export function onRoad(x, z) {
  const n = nearestRoad(x, z)
  return n && n.dist < n.road.w / 2 + 1.5 ? n : null
}

// Find the graph edge that contains a point on a road
export function edgeAt(x, z) {
  let best = -1, bd = 1e9
  for (let i = 0; i < EDGES.length; i++) {
    const e = EDGES[i], A = NODES[e.a], Bn = NODES[e.b]
    const minx = Math.min(A.x, Bn.x), maxx = Math.max(A.x, Bn.x)
    const minz = Math.min(A.z, Bn.z), maxz = Math.max(A.z, Bn.z)
    const px = Math.max(minx, Math.min(maxx, x)), pz = Math.max(minz, Math.min(maxz, z))
    const d = Math.hypot(px - x, pz - z)
    if (d < bd) { bd = d; best = i }
  }
  return best
}

// Dijkstra with a binary heap. Weighted so the cab prefers fast roads a bit.
const kindCost = { hwy: 0.7, art: 0.9, res: 1.15, dirt: 1.4, lot: 1.3 }
export function route(fromX, fromZ, heading, toX, toZ) {
  const se = edgeAt(fromX, fromZ)
  const te = edgeAt(toX, toZ)
  if (se < 0 || te < 0) return null
  const N = NODES.length
  const dist = new Float64Array(N).fill(Infinity)
  const prev = new Int32Array(N).fill(-1)
  const heap = []
  const push = (n, d) => {
    heap.push([d, n])
    let i = heap.length - 1
    while (i > 0) {
      const p = (i - 1) >> 1
      if (heap[p][0] <= heap[i][0]) break
      ;[heap[p], heap[i]] = [heap[i], heap[p]]
      i = p
    }
  }
  const pop = () => {
    const top = heap[0]
    const last = heap.pop()
    if (heap.length) {
      heap[0] = last
      let i = 0
      for (;;) {
        const l = i * 2 + 1, r = l + 1
        let m = i
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r
        if (m === i) break
        ;[heap[m], heap[i]] = [heap[i], heap[m]]
        i = m
      }
    }
    return top
  }
  // start from both ends of the current edge; going backwards costs a U-turn penalty
  const E = EDGES[se]
  const fx = Math.sin(heading), fz = Math.cos(heading)
  for (const n of [E.a, E.b]) {
    const nd = NODES[n]
    const dx = nd.x - fromX, dz = nd.z - fromZ
    const d = Math.hypot(dx, dz)
    const behind = d > 4 && (dx * fx + dz * fz) / d < -0.3
    const cost = d + (behind ? 160 : 0)
    if (cost < dist[n]) { dist[n] = cost; push(n, cost) }
  }
  const T = EDGES[te]
  const goal = new Set([T.a, T.b])
  while (heap.length) {
    const [d, n] = pop()
    if (d > dist[n]) continue
    for (const ei of NODES[n].edges) {
      const e = EDGES[ei]
      const m = e.a === n ? e.b : e.a
      const nd = d + e.len * kindCost[e.road.kind]
      if (nd < dist[m]) { dist[m] = nd; prev[m] = n; push(m, nd) }
    }
  }
  // pick best goal end including leg to target
  let bestG = -1, bestD = Infinity
  for (const g of goal) {
    const total = dist[g] + Math.hypot(NODES[g].x - toX, NODES[g].z - toZ)
    if (total < bestD) { bestD = total; bestG = g }
  }
  if (bestG < 0 || !isFinite(bestD)) return null
  const path = []
  for (let n = bestG; n >= 0; n = prev[n]) path.push(n)
  path.reverse()
  const pts = [[fromX, fromZ], ...path.map((n) => [NODES[n].x, NODES[n].z]), [toX, toZ]]
  return { nodes: path, pts, cost: bestD }
}

export function pathLength(pts) {
  let L = 0
  for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
  return L
}

// Name of the road that connects two nodes
export function edgeBetween(a, b) {
  for (const ei of NODES[a].edges) {
    const e = EDGES[ei]
    if ((e.a === a && e.b === b) || (e.a === b && e.b === a)) return e
  }
  return null
}

export const toWorld = ([bx, bz]) => [bx * B, bz * B]
