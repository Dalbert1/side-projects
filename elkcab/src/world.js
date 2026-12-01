import * as THREE from 'three'
import { B, ROADS, BARS, SPOTS, LAKE, RAIL_Z, RAIL_X, BOUNDS, NODES, EDGES, toWorld } from './map.js'
import * as T from './textures.js'
import { part, merge, mergedMesh, vcMat, vcMatGlow, BOX, BOX_UP, CYL, CYL_UP, CYL6, CONE4, CONE, SPHERE } from './geom.js'
import { makePickup, makeSemi } from './vehicles.js'

const rand = T.rng(918)
const rr = (a, b) => a + rand() * (b - a)
const pick = (arr) => arr[Math.floor(rand() * arr.length)]

export function buildWorld(scene, col) {
  const glow = { small: [], lamp: [], big: [] }
  const reserved = []
  const lots = []
  const anims = []

  // ------------------------------------------------------------------ sky
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { sunDir: { value: new THREE.Vector3(-0.85, 0.06, 0.25).normalize() } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec3 vDir; uniform vec3 sunDir;
      void main(){
        float h = vDir.y;
        vec3 top = vec3(0.10,0.09,0.28);
        vec3 mid = vec3(0.55,0.27,0.42);
        vec3 hor = vec3(1.0,0.55,0.25);
        vec3 c = mix(hor, mid, smoothstep(0.0,0.18,h));
        c = mix(c, top, smoothstep(0.15,0.7,h));
        float s = max(dot(normalize(vDir), sunDir), 0.0);
        c += vec3(1.0,0.6,0.25) * pow(s, 18.0) * 0.6;
        c += vec3(1.0,0.85,0.5) * smoothstep(0.9985, 0.9995, s);
        if (h < 0.0) c = mix(hor*0.8, vec3(0.35,0.2,0.18), smoothstep(0.0,-0.1,h));
        gl_FragColor = vec4(c,1.0);
      }`,
  })
  const sky = new THREE.Mesh(new THREE.SphereGeometry(2600, 32, 16), skyMat)
  sky.renderOrder = -1
  scene.add(sky)

  scene.fog = new THREE.Fog(0xb4664a, 260, 1100)
  scene.add(new THREE.HemisphereLight(0x9a8ad0, 0x6b3a20, 1.25))
  const sun = new THREE.DirectionalLight(0xffa060, 1.6)
  sun.position.set(-800, 120, 260)
  scene.add(sun)

  // ------------------------------------------------------------------ ground
  const prairie = T.prairieTexture()
  prairie.repeat.set(70, 70)
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(7000, 7000), new THREE.MeshLambertMaterial({ map: prairie }))
  ground.rotation.x = -Math.PI / 2
  ground.position.y = -0.02
  scene.add(ground)

  // ------------------------------------------------------------------ roads
  const asphalt = T.asphaltTexture()
  const dirt = T.dirtRoadTexture()
  const roadRects = ROADS.map((rd) => {
    const h = rd.w / 2
    return rd.axis === 'x'
      ? { minX: rd.a[0] - h, maxX: rd.b[0] + h, minZ: rd.a[1] - h, maxZ: rd.a[1] + h, rd }
      : { minX: rd.a[0] - h, maxX: rd.a[0] + h, minZ: rd.a[1] - h, maxZ: rd.b[1] + h, rd }
  })

  function quadGeo(list, y, uvScale) {
    const pos = [], uv = [], idx = []
    for (const q of list) {
      const i = pos.length / 3
      const { minX, maxX, minZ, maxZ } = q
      pos.push(minX, y, minZ, maxX, y, minZ, maxX, y, maxZ, minX, y, maxZ)
      const along = q.alongX
      const L = (along ? maxX - minX : maxZ - minZ) / uvScale
      const W = (along ? maxZ - minZ : maxX - minX) / uvScale
      if (along) uv.push(0, 0, L, 0, L, W, 0, W)
      else uv.push(0, 0, W, 0, W, L, 0, L)
      idx.push(i, i + 2, i + 1, i, i + 3, i + 2)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    g.setIndex(idx)
    g.computeVertexNormals()
    return g
  }

  const paved = { hwy: [], art: [], res: [] }
  const dirtQ = []
  for (const r of roadRects) {
    const q = { ...r, alongX: r.rd.axis === 'x' }
    if (r.rd.kind === 'dirt') dirtQ.push(q)
    else paved[r.rd.kind].push(q)
  }
  const asphaltMat = new THREE.MeshLambertMaterial({ map: asphalt })
  scene.add(new THREE.Mesh(quadGeo(paved.res, 0.03, 16), asphaltMat))
  scene.add(new THREE.Mesh(quadGeo(paved.art, 0.05, 16), asphaltMat))
  scene.add(new THREE.Mesh(quadGeo(paved.hwy, 0.07, 16), asphaltMat))
  scene.add(new THREE.Mesh(quadGeo(dirtQ, 0.02, 12), new THREE.MeshLambertMaterial({ map: dirt })))

  // Lane lines per graph edge, trimmed at busy intersections
  const yellow = [], white = []
  for (const e of EDGES) {
    const rd = e.road
    if (rd.kind !== 'art' && rd.kind !== 'hwy') continue
    const A = NODES[e.a], Bn = NODES[e.b]
    const trimA = A.edges.length > 2 ? 8 : 0
    const trimB = Bn.edges.length > 2 ? 8 : 0
    const along = rd.axis === 'x'
    const p0 = (along ? A.x : A.z) + trimA
    const p1 = (along ? Bn.x : Bn.z) - trimB
    if (p1 - p0 < 2) continue
    const fixed = along ? A.z : A.x
    const strip = (off, w, list) => {
      list.push(along
        ? { minX: p0, maxX: p1, minZ: fixed + off - w / 2, maxZ: fixed + off + w / 2, alongX: true }
        : { minX: fixed + off - w / 2, maxX: fixed + off + w / 2, minZ: p0, maxZ: p1, alongX: false })
    }
    strip(0, 0.7, yellow)
    if (rd.kind === 'hwy') { strip(5.5, 0.35, white); strip(-5.5, 0.35, white) }
  }
  const yTex = T.lineTexture('#e8b923', false, true)
  const wTex = T.lineTexture('#eeeeee', true, false)
  const lineMat = (t) => new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, color: 0xcccccc })
  {
    // u across strip 0..1, v along in units of 6
    const mk = (list, tx, y, rep) => {
      const g = quadGeo(list, y, 1)
      const uv = g.attributes.uv
      for (let i = 0; i < list.length; i++) {
        const q = list[i]
        const L = (q.alongX ? q.maxX - q.minX : q.maxZ - q.minZ) / rep
        // map across to 0..1 and along to L
        const vals = q.alongX ? [[0, 0], [L, 0], [L, 1], [0, 1]] : [[0, 0], [1, 0], [1, L], [0, L]]
        for (let k = 0; k < 4; k++) uv.setXY(i * 4 + k, vals[k][0], vals[k][1])
      }
      // texture's "along" axis is v, so swap for x roads by rotating texture coords
      for (let i = 0; i < list.length; i++) {
        if (!list[i].alongX) continue
        for (let k = 0; k < 4; k++) {
          const u = uv.getX(i * 4 + k), v = uv.getY(i * 4 + k)
          uv.setXY(i * 4 + k, v, u)
        }
      }
      const m = new THREE.Mesh(g, lineMat(tx))
      m.renderOrder = 1
      scene.add(m)
    }
    mk(yellow, yTex, 0.09, 30)
    mk(white, wTex, 0.09, 12)
  }

  // ------------------------------------------------------------------ helpers
  function hitsRoad(minX, minZ, maxX, maxZ, pad) {
    for (const r of roadRects) {
      if (maxX + pad > r.minX && minX - pad < r.maxX && maxZ + pad > r.minZ && minZ - pad < r.maxZ) return true
    }
    return false
  }
  function hitsReserved(minX, minZ, maxX, maxZ) {
    for (const r of reserved) if (maxX > r.minX && minX < r.maxX && maxZ > r.minZ && minZ < r.maxZ) return true
    return false
  }
  function inLake(x, z, pad = 0) {
    const dx = (x - LAKE.x) / (LAKE.rx + pad), dz = (z - LAKE.z) / (LAKE.rz + pad)
    return dx * dx + dz * dz < 1
  }
  function free(x, z, w, d, pad = 2) {
    const minX = x - w / 2, maxX = x + w / 2, minZ = z - d / 2, maxZ = z + d / 2
    if (minX < BOUNDS.minX || maxX > BOUNDS.maxX || minZ < BOUNDS.minZ || maxZ > BOUNDS.maxZ) return false
    if (Math.abs(z - RAIL_Z) < d / 2 + 9) return false
    if (inLake(x, z, Math.max(w, d) / 2 + 6)) return false
    if (hitsRoad(minX, minZ, maxX, maxZ, pad)) return false
    if (hitsReserved(minX, minZ, maxX, maxZ)) return false
    if (col.overlaps(minX - 1, minZ - 1, maxX + 1, maxZ + 1)) return false
    return true
  }
  const reserve = (x, z, w, d) => reserved.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 })

  // keep the curb clear where people wait and where the bars park
  for (const s of SPOTS) {
    const [x, z] = toWorld(s.at)
    reserve(x, z, 22, 22)
  }

  // ------------------------------------------------------------------ instancing buckets
  const inst = {}
  function addInst(type, x, y, z, sx, sy, sz, color, ry = 0) {
    ;(inst[type] = inst[type] || []).push([x, y, z, sx, sy, sz, color, ry])
  }
  function building(type, x, z, w, d, h, color, collide = true) {
    addInst(type, x, 0, z, w, h, d, color)
    if (collide) col.addCentered(x, z, w, d, type)
  }
  function house(x, z, w, d, rot) {
    const h = rr(3.6, 4.6)
    const body = pick(['#e8dcc4', '#cdb79a', '#b9c4c8', '#e0d6b0', '#a9b59a', '#d8c2a8', '#f0ece2', '#c9a27e'])
    addInst('house', x, 0, z, w, h, d, body, rot)
    addInst('roof', x, h, z, w * 1.12, rr(2.0, 3.0), d * 1.12, pick(['#4a3a32', '#5b5450', '#6a4030', '#3d3d42', '#70625a']))
    col.addCentered(x, z, w, d, 'house')
  }
  function tree(x, z, s = 1) {
    addInst('trunk', x, 0, z, 0.7 * s, 3 * s, 0.7 * s, '#5a4030')
    addInst('crown', x, 2.4 * s + 2, z, 6 * s, 5.5 * s, 6 * s, pick(['#3f5a2a', '#4d6630', '#566b35', '#38502a']))
    col.addCentered(x, z, 1.2 * s, 1.2 * s, 'tree')
  }
  function addGlow(set, x, y, z, color) {
    glow[set].push(x, y, z, ...new THREE.Color(color).toArray())
  }
  function lot(x, z, w, d) {
    lots.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, alongX: true })
    reserve(x, z, w, d)
  }
  function signBoard(lines, color, glowCol, x, y, z, w, h, ry, opts) {
    const t = T.signTexture(lines, color, glowCol, opts)
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide, fog: true }))
    m.position.set(x, y, z)
    m.rotation.y = ry
    scene.add(m)
    addGlow('big', x, y, z, glowCol)
    return m
  }
  function parked(x, z, ry, semi) {
    const v = semi ? makeSemi(pick(['#7a1f1f', '#1f3f7a', '#ddd', '#222']), pick(['box', 'tank', 'flat'])) : makePickup(pick(['#ddd', '#222', '#7a1f1f', '#2f4f7a', '#a8a8a8', '#c9c2b0']), { rack: rand() < 0.5 })
    v.position.set(x, 0, z)
    v.rotation.y = ry
    scene.add(v)
    const r = v.userData.radius, L = v.userData.len
    const along = Math.abs(Math.sin(ry)) > 0.5
    col.addCentered(x, z, along ? L : r * 1.7, along ? r * 1.7 : L, 'car')
  }

  // ------------------------------------------------------------------ the bars
  const barMeshes = {}
  for (const bar of BARS) {
    const b = bar.build
    const bx = b.x * B, bz = b.z * B
    const [zx, zz] = toWorld(bar.zone)
    const parts = [], gl = []
    let faceRy = 0, fx = 0, fz = 0
    // which way the front faces (toward the drop zone)
    if (Math.abs(zx - bx) > Math.abs(zz - bz)) { fx = Math.sign(zx - bx); faceRy = fx > 0 ? Math.PI / 2 : -Math.PI / 2 } else { fz = Math.sign(zz - bz); faceRy = fz > 0 ? 0 : Math.PI }
    const fw = fx ? b.d : b.w // facade width
    const halfDepth = fx ? b.w / 2 : b.d / 2
    const frontX = bx + fx * halfDepth, frontZ = bz + fz * halfDepth
    const sideX = fz ? 1 : 0, sideZ = fx ? 1 : 0
    const P = (geo, color, ox, y, oz, sx, sy, sz, ry = 0) => {
      // ox along the facade, oz outward from front
      const x = frontX + sideX * ox + fx * oz
      const z = frontZ + sideZ * ox + fz * oz
      const sxw = fx ? sz : sx, szw = fx ? sx : sz
      parts.push(part(geo, color, x, y, z, 0, ry, 0, sxw, sy, szw))
    }
    if (bar.style === 'palace') {
      parts.push(part(BOX_UP, '#c9b48a', bx, 0, bz, 0, 0, 0, b.w, b.h, b.d))
      parts.push(part(CONE4, '#7a5a3a', bx, b.h, bz, 0, 0, 0, b.w * 1.05, 5, b.d * 1.05))
      P(BOX_UP, '#8a5a32', 0, 0, 0.6, fw * 0.7, b.h + 6, 1.2) // false front
      P(BOX_UP, '#3a2416', 0, 0, 1.4, 6, 4.2, 0.3) // doors
      P(BOX_UP, '#5a3a22', 0, 4.4, 4, fw * 0.75, 0.4, 7) // porch roof
      for (const s of [-1, 1]) P(BOX_UP, '#5a3a22', s * fw * 0.33, 0, 7, 0.5, 4.4, 0.5)
      // marquee on poles by the highway
      const sx = zx + 18, sz = zz + 14
      parts.push(part(BOX_UP, '#444', sx - 7, 0, sz, 0, 0, 0, 0.7, 12, 0.7))
      parts.push(part(BOX_UP, '#444', sx + 7, 0, sz, 0, 0, 0, 0.7, 12, 0.7))
      signBoard(bar.sign, bar.color, bar.glow, sx, 15, sz, 18, 8, 0)
      signBoard(['LIVE MUSIC', 'TONIGHT'], '#fff2c0', '#ff4fa3', sx, 9.6, sz + 0.1, 14, 3.4, 0, { size: 70, font: 'Arial Black, Arial' })
      // a neon star on the false front
      signBoard(['★'], '#ffe27a', '#ffb02e', frontX + fz * 0, b.h + 3, frontZ + 1.3 * fz, 6, 6, faceRy, { size: 200, font: 'Arial', w: 256, h: 256 })
      col.addCentered(sx, sz, 16, 1.4, 'sign')
    } else if (bar.style === 'longhorn') {
      parts.push(part(BOX_UP, '#6b4a2e', bx, 0, bz, 0, 0, 0, b.w, b.h, b.d))
      parts.push(part(BOX_UP, '#4a3020', bx, b.h, bz, 0, 0, 0, b.w + 0.6, 0.6, b.d + 0.6))
      P(BOX_UP, '#5a3c24', 0, 0, 0.5, fw * 0.9, b.h + 4, 1)
      P(BOX_UP, '#2a1a10', 0, 0, 1.1, 4, 4, 0.3)
      // giant horns on the roof line
      P(BOX_UP, '#3a2416', 0, b.h + 4, 0.5, 3.2, 2.6, 2.2)
      for (const s of [-1, 1]) {
        const cx = frontX + sideX * s * 4.4 + fx * 0.5, cz = frontZ + sideZ * s * 4.4 + fz * 0.5, cy = b.h + 6.2
        const tilt = Math.PI / 2 - 0.4
        const rx = sideZ ? s * tilt : 0, rz = sideX ? -s * tilt : 0
        const dx = sideX * s * Math.cos(0.4), dz = sideZ * s * Math.cos(0.4), dy = Math.sin(0.4)
        parts.push(part(CYL, '#efe6cf', cx, cy, cz, rx, 0, rz, 1.1, 6.5, 1.1))
        parts.push(part(CONE, '#efe6cf', cx + dx * 3.1, cy + dy * 3.1, cz + dz * 3.1, rx, 0, rz, 1.0, 2.6, 1.0))
      }
      signBoard(bar.sign, bar.color, bar.glow, frontX + fx * 1.4, b.h - 1.5, frontZ + fz * 1.4, 12, 5, faceRy)
      // tall pole sign by Van Buren
      const sx = zx - fx * 6, sz = zz - 12
      parts.push(part(BOX_UP, '#444', sx, 0, sz, 0, 0, 0, 0.8, 11, 0.8))
      signBoard(['LONGHORN', 'COLD BEER'], '#ffe0b0', bar.glow, sx, 13, sz, 11, 5.5, Math.PI / 2, { font: 'Rye, Georgia, serif' })
      col.addCentered(sx, sz, 1.4, 1.4, 'sign')
    } else if (bar.style === 'saloon') {
      parts.push(part(BOX_UP, '#8a2a20', bx, 0, bz, 0, 0, 0, b.w, b.h, b.d))
      P(BOX_UP, '#a8352a', 0, 0, 0.5, fw * 0.95, b.h + 5, 1)
      P(BOX_UP, '#2a1a10', 0, 0, 1.1, 4.5, 4.2, 0.3)
      P(BOX_UP, '#5a3a22', 0, 4.4, 3.2, fw * 0.95, 0.35, 5.5)
      for (const s of [-0.45, -0.15, 0.15, 0.45]) P(BOX_UP, '#5a3a22', s * fw, 0, 5.7, 0.4, 4.4, 0.4)
      signBoard(bar.sign, '#ffd2a0', bar.glow, frontX + fx * 1.2, b.h + 1.6, frontZ + fz * 1.2, 16, 6, faceRy)
    } else {
      // hotel with the lounge in front
      parts.push(part(BOX_UP, '#c8b8a0', bx, 0, bz, 0, 0, 0, b.w, b.h, b.d))
      for (let fl = 0; fl < 3; fl++) for (let k = -5; k <= 5; k++) {
        const lit = rand() < 0.55
        const color = lit ? '#ffcf86' : '#2e3440'
        const x = frontX + sideX * k * 2.9 + fx * 0.06, z = frontZ + sideZ * k * 2.9 + fz * 0.06
        ;(lit ? gl : parts).push(part(BOX, color, x, 3 + fl * 4, z, 0, 0, 0, fx ? 0.1 : 1.6, 1.6, fx ? 1.6 : 0.1))
      }
      P(BOX_UP, '#2a3a5a', 0, 0, 3.5, 14, 4.2, 7) // lounge entrance
      signBoard(bar.sign, bar.color, bar.glow, frontX + fx * 7.2, 6.2, frontZ + fz * 7.2, 13, 5, faceRy)
      col.addCentered(frontX + fx * 3.5, frontZ + fz * 3.5, fx ? 7 : 14, fx ? 14 : 7, 'bar')
    }
    const m = mergedMesh(parts)
    scene.add(m)
    if (gl.length) scene.add(new THREE.Mesh(merge(gl), vcMatGlow))
    barMeshes[bar.id] = m
    col.addCentered(bx, bz, b.w, b.d, 'bar')
    reserve(bx, bz, b.w + 6, b.d + 6)
    // parking lot between the building and the road
    const lw = Math.abs(zx - frontX) + 14, ld = 34
    const lx = (zx + frontX) / 2, lz = (zz + frontZ) / 2
    if (fx) lot(lx, lz, lw, ld)
    else lot(lx, lz, ld + 10, Math.abs(zz - frontZ) + 14)
    // a couple parked pickups to sell it
    for (let i = 0; i < 3; i++) {
      const off = (i - 1) * 6 + (i === 1 ? 14 : 0)
      const px = fz ? frontX + 12 + off : frontX + fx * 7
      const pz = fz ? frontZ + fz * 7 : frontZ + 12 + off
      if (Math.hypot(px - zx, pz - zz) > 11) parked(px, pz, fz ? 0 : Math.PI / 2)
    }
  }

  // ------------------------------------------------------------------ landmarks
  // National Route 66 Museum and Rig 114 on W 3rd
  {
    const mx = -27 * B, mz = 3 * B - 36
    building('store', mx, mz, 34, 18, 8, '#e6dcc6')
    addInst('roof', mx, 8, mz, 36, 3, 20, '#9a3a2a')
    const t = T.route66Texture()
    const shield = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshLambertMaterial({ map: t, transparent: true, side: THREE.DoubleSide }))
    shield.position.set(mx + 22, 11, 3 * B - 14)
    scene.add(shield)
    addInst('pole', mx + 22, 0, 3 * B - 14.3, 0.6, 7, 0.6, '#555')
    col.addCentered(mx + 22, 3 * B - 14.3, 1, 1, 'sign')
    signBoard(['NATIONAL ROUTE 66', 'MUSEUM'], '#fff2d0', '#ff6a3a', mx, 10.5, mz + 9.2, 20, 4, 0, { font: 'Arial Black, Arial' })
    rig(mx - 30, mz - 4, 62, true)
    lot(mx, 3 * B - 17, 40, 18)
  }
  // Casa Grande Hotel, 103 E 3rd
  {
    const x = 0.5 * B, z = 2.5 * B + 1
    building('store', x, z, 22, 18, 10, '#b66a4a')
    signBoard(['CASA GRANDE'], '#ffe2a0', '#ff8a3a', x, 11.5, z + 9.3, 14, 3, 0, { font: 'Rye, Georgia, serif', h: 128 })
  }
  // Water tower
  {
    const x = -5.5 * B, z = -5.5 * B
    const p = []
    for (const [dx, dz] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) p.push(part(BOX_UP, '#b8bcc0', x + dx, 0, z + dz, 0, 0, 0, 0.7, 30, 0.7))
    p.push(part(CYL_UP, '#b8bcc0', x, 0, z, 0, 0, 0, 1.6, 30, 1.6))
    p.push(part(CONE, '#c8ccd0', x, 38, z, 0, 0, 0, 15, 4, 15))
    scene.add(mergedMesh(p))
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 8, 24, 1, true), new THREE.MeshLambertMaterial({ map: T.waterTowerTexture() }))
    tank.position.set(x, 34, z)
    scene.add(tank)
    const bottom = new THREE.Mesh(new THREE.SphereGeometry(7, 20, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#c8ccd0' }))
    bottom.position.set(x, 30, z)
    scene.add(bottom)
    col.addCentered(x, z, 10, 10, 'tower')
    addGlow('small', x, 42.5, z, '#ff2020')
    reserve(x, z, 16, 16)
  }
  // Grain elevator by the tracks
  {
    const x = 3.8 * B, z = 3.55 * B
    const p = []
    for (let i = 0; i < 4; i++) p.push(part(CYL_UP, '#d8d2c4', x - 6 + i * 4.2, 0, z, 0, 0, 0, 4.2, 28, 4.2))
    p.push(part(BOX_UP, '#c8c2b4', x + 7, 0, z, 0, 0, 0, 4, 36, 4))
    p.push(part(BOX_UP, '#8a8478', x - 1, 28, z, 0, 0, 0, 18, 1.5, 3))
    scene.add(mergedMesh(p))
    col.addCentered(x, z, 22, 6, 'elevator')
    addGlow('small', x + 7, 36.5, z, '#ff3030')
  }
  // Great Plains Medical Center
  {
    const x = -17 * B, z = 1.6 * B
    building('store', x, z - 6, 40, 24, 12, '#d8d4cc')
    signBoard(['EMERGENCY'], '#ffffff', '#ff2a2a', x + 12, 9, z + 6.2, 12, 2.6, 0, { font: 'Arial Black, Arial', h: 128 })
  }
  // Big box store east side
  {
    const x = 19 * B, z = 1.5 * B
    building('metal', x, z - 10, 60, 30, 10, '#d8d0c0')
    signBoard(['SUPERCENTER'], '#ffffff', '#3a9bff', x, 8, z + 5.3, 22, 3.6, 0, { font: 'Arial Black, Arial', h: 128 })
    lot(x, 3 * B - 22, 70, 22)
  }
  // Truck stop at Exit 41
  {
    const x = 31.6 * B, z = 21.2 * B
    building('store', x + 14, z - 10, 24, 16, 6, '#e0dcd0')
    const p = []
    p.push(part(BOX_UP, '#e8e8e8', x, 6, z + 4, 0, 0, 0, 26, 1.2, 14))
    for (const dx of [-10, 0, 10]) p.push(part(BOX_UP, '#c00', x + dx, 0, z + 4, 0, 0, 0, 0.8, 6, 0.8))
    scene.add(mergedMesh(p))
    for (const dx of [-10, 0, 10]) col.addCentered(x + dx, z + 4, 1.4, 1.4, 'pump')
    addGlow('lamp', x, 5.6, z + 4, '#fff2d6')
    signBoard(['DIESEL', '24 HRS'], '#ffffff', '#ff2a2a', x + 30, 14, z + 12, 9, 6, -Math.PI / 2, { font: 'Arial Black, Arial' })
    addInst('pole', x + 30, 0, z + 12, 0.7, 11, 0.7, '#555')
    parked(x + 22, z + 24, Math.PI / 2, true)
    parked(x + 22, z + 31, Math.PI / 2, true)
    lot(x + 6, z + 10, 50, 36)
  }
  // Motel row at Exit 38
  {
    const z = 22.2 * B
    for (const [x, name] of [[-2.2 * B, 'MOTEL'], [-4.6 * B, 'INN']]) {
      building('trailer', x, z + 10, 34, 12, 6.5, '#e6d8c0')
      signBoard([name, 'VACANCY'], '#ffffff', '#ff3a7a', x + 14, 11, z - 6, 8, 5, 0, { font: 'Arial Black, Arial' })
      addInst('pole', x + 14, 0, z - 6.2, 0.6, 8.5, 0.6, '#555')
      col.addCentered(x + 14, z - 6.2, 1, 1, 'sign')
      lot(x, z - 1, 36, 12)
    }
  }
  // Washateria on 3rd
  {
    const x = -6.5 * B, z = 2.5 * B + 1
    building('store', x, z, 20, 14, 6, '#b8c8c0')
    signBoard(['WASHATERIA'], '#ffffff', '#4ad0ff', x, 7.2, z + 7.2, 12, 2.4, 0, { font: 'Arial Black, Arial', h: 128 })
  }
  // Golf course
  {
    const g = new THREE.Mesh(new THREE.PlaneGeometry(5.5 * B, 3.2 * B), new THREE.MeshLambertMaterial({ color: '#5e7d36' }))
    g.rotation.x = -Math.PI / 2
    g.position.set(-15 * B, 0.01, -14.1 * B)
    scene.add(g)
    for (let i = 0; i < 4; i++) {
      const fx = -15 * B + rr(-90, 90), fz = -14.1 * B + rr(-50, 50)
      addInst('pole', fx, 0, fz, 0.15, 4, 0.15, '#ddd')
      addInst('flag', fx + 0.6, 3.4, fz, 1.2, 0.8, 0.05, '#e02020')
    }
    for (let i = 0; i < 26; i++) {
      const x = -15 * B + rr(-105, 105), z = -14.1 * B + rr(-60, 60)
      if (free(x, z, 3, 3)) tree(x, z, rr(0.9, 1.3))
    }
    reserve(-15 * B, -14.1 * B, 5.5 * B, 3.2 * B)
  }
  // Pipe yard and frac sand yard
  {
    const x = 14 * B, z = 6.3 * B
    building('metal', x + 18, z - 6, 26, 18, 9, '#b8c0c8')
    for (let row = 0; row < 3; row++) for (let i = 0; i < 6; i++) addInst('pipe', x - 14, 0.7 + row * 1.25, z - 8 + i * 1.3, 22, 1.2, 1.2, '#7a6a5a', Math.PI / 2)
    col.addCentered(x - 14, z - 4.7, 22, 9, 'pipe')
    const sx = -8 * B, sz = 21.4 * B
    const p = []
    for (let i = 0; i < 3; i++) p.push(part(CYL_UP, '#d0d0c8', sx - 12 + i * 8, 0, sz + 8, 0, 0, 0, 6, 22, 6))
    p.push(part(CONE, '#d8b878', sx + 14, 0, sz + 8, 0, 0, 0, 14, 7, 14))
    scene.add(mergedMesh(p))
    col.addCentered(sx - 4, sz + 8, 24, 7, 'silo')
    col.addCentered(sx + 14, sz + 8, 10, 10, 'sand')
  }
  // Man camps: rows of trailer houses
  function manCamp(cx, cz, cols, rows, sign) {
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const x = cx + i * 18, z = cz + j * 9
      if (free(x, z, 14, 4.4, 1)) building('trailer', x, z, 14, 4.4, 3.4, '#f0f0ea')
    }
    if (sign) signBoard(sign, '#ffffff', '#ffb02e', cx - 6, 5, cz - 8, 9, 3, 0, { font: 'Arial Black, Arial', h: 160 })
  }
  manCamp(-35.6 * B, 10.3 * B + 14, 4, 4, ['CREW CAMP'])
  manCamp(16.4 * B, 20.4 * B + 15, 5, 3, ['MAN CAMP'])

  // Drilling rigs and the wind farm
  rig(4.4 * B, -14.15 * B, 46, false)
  rig(27.6 * B, -13.2 * B, 44, false)
  function rig(x, z, h, museum) {
    const p = [], g = []
    const base = 8, top = 1.6
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const lean = (base - top) / 2 / h
      p.push(part(BOX_UP, museum ? '#d8d0b0' : '#d8a020', x + sx * base / 2, 3, z + sz * base / 2, sz * lean * 1.0, 0, -sx * lean, 0.45, h, 0.45))
    }
    for (let k = 1; k < 8; k++) {
      const y = 3 + (h * k) / 8
      const w = base - (base - top) * (k / 8)
      p.push(part(BOX, '#b88818', x, y, z - w / 2, 0, 0, 0, w, 0.25, 0.25))
      p.push(part(BOX, '#b88818', x, y, z + w / 2, 0, 0, 0, w, 0.25, 0.25))
      p.push(part(BOX, '#b88818', x - w / 2, y, z, 0, 0, 0, 0.25, 0.25, w))
      p.push(part(BOX, '#b88818', x + w / 2, y, z, 0, 0, 0, 0.25, 0.25, w))
      if (k % 2 === 0) g.push(part(BOX, '#fff4d0', x + w / 2, y, z, 0, 0, 0, 0.3, 0.3, 0.3))
    }
    p.push(part(BOX_UP, '#5a5a5a', x, 0, z, 0, 0, 0, 12, 3, 12)) // substructure
    if (!museum) {
      p.push(part(BOX_UP, '#d04020', x + 12, 0, z, 0, 0, 0, 8, 3.4, 4)) // doghouse
      p.push(part(BOX_UP, '#888', x - 14, 0, z + 2, 0, 0, 0, 12, 3, 3.5)) // pipe rack
      for (let i = 0; i < 3; i++) p.push(part(CYL_UP, '#e8e8e0', x - 10 + i * 5, 0, z - 13, 0, 0, 0, 4, 6, 4)) // tanks
      col.addCentered(x - 5, z - 13, 15, 4, 'tank')
      col.addCentered(x + 12, z, 8, 4, 'doghouse')
    }
    scene.add(mergedMesh(p))
    if (g.length) scene.add(new THREE.Mesh(merge(g), vcMatGlow))
    addGlow('lamp', x, h + 3, z, '#fff6d8')
    addGlow('small', x, h + 4, z, '#ff2020')
    col.addCentered(x, z, 12, 12, 'rig')
  }

  // Wind turbines out on the horizon
  const blades = []
  {
    const p = []
    const spots = []
    for (let i = 0; i < 8; i++) spots.push([rr(-46, 46) * B, rr(-34, -26) * B])
    for (let i = 0; i < 6; i++) spots.push([rr(40, 50) * B, rr(-20, 20) * B])
    for (let i = 0; i < 5; i++) spots.push([rr(-52, -42) * B, rr(-24, 6) * B])
    for (const [x, z] of spots) {
      p.push(part(CYL_UP, '#e8e8ec', x, 0, z, 0, 0, 0, 3, 80, 3))
      p.push(part(BOX, '#e8e8ec', x, 81, z, 0, 0, 0, 3, 3, 7))
      addGlow('small', x, 84, z, '#ff1010')
      const bl = []
      for (let k = 0; k < 3; k++) bl.push(part(BOX, '#f2f2f4', 0, 14, 0, 0, 0, 0, 1.6, 28, 0.4).rotateZ((k * Math.PI * 2) / 3))
      const m = new THREE.Mesh(merge(bl), vcMat)
      m.position.set(x, 81, z + 3.8)
      m.rotation.z = rand() * 6
      scene.add(m)
      blades.push(m)
    }
    scene.add(mergedMesh(p))
  }

  // ------------------------------------------------------------------ lake
  {
    const water = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshLambertMaterial({ color: '#3a5a7a', emissive: '#40304a' }))
    water.rotation.x = -Math.PI / 2
    water.scale.set(LAKE.rx, LAKE.rz, 1)
    water.position.set(LAKE.x, 0.04, LAKE.z)
    scene.add(water)
    const shore = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshLambertMaterial({ color: '#b89a6a' }))
    shore.rotation.x = -Math.PI / 2
    shore.scale.set(LAKE.rx + 7, LAKE.rz + 7, 1)
    shore.position.set(LAKE.x, 0.025, LAKE.z)
    scene.add(shore)
    for (let i = 0; i < 40; i++) {
      const a = rand() * Math.PI * 2
      const x = LAKE.x + Math.cos(a) * (LAKE.rx + rr(12, 30)), z = LAKE.z + Math.sin(a) * (LAKE.rz + rr(12, 30))
      if (free(x, z, 3, 3)) tree(x, z, rr(1, 1.4))
    }
  }

  // ------------------------------------------------------------------ rail line
  const crossings = []
  {
    const len = RAIL_X[1] - RAIL_X[0]
    const bal = new THREE.Mesh(new THREE.PlaneGeometry(len, 7), new THREE.MeshLambertMaterial({ color: '#6a625a' }))
    bal.rotation.x = -Math.PI / 2
    bal.position.set(0, 0.06, RAIL_Z)
    scene.add(bal)
    const p = []
    p.push(part(BOX, '#8a8a8a', 0, 0.25, RAIL_Z - 1.45, 0, 0, 0, len, 0.25, 0.2))
    p.push(part(BOX, '#8a8a8a', 0, 0.25, RAIL_Z + 1.45, 0, 0, 0, len, 0.25, 0.2))
    scene.add(mergedMesh(p))
    const ties = new THREE.InstancedMesh(BOX, new THREE.MeshLambertMaterial({ color: '#4a3a2c' }), Math.floor(len / 2.4))
    const m = new THREE.Matrix4()
    for (let i = 0; i < ties.count; i++) {
      m.makeScale(0.8, 0.18, 4.2).setPosition(RAIL_X[0] + i * 2.4, 0.1, RAIL_Z)
      ties.setMatrixAt(i, m)
    }
    scene.add(ties)
    for (const rd of ROADS) {
      if (rd.axis !== 'z' || rd.a[1] > RAIL_Z || rd.b[1] < RAIL_Z) continue
      crossings.push({ x: rd.a[0], w: rd.w, down: false, armT: 0, roadKind: rd.kind })
    }
  }
  // crossbucks and arms
  const armMesh = new THREE.InstancedMesh(BOX, new THREE.MeshLambertMaterial({ color: '#eeeeee' }), crossings.length * 2)
  const armStripe = new THREE.InstancedMesh(BOX, new THREE.MeshBasicMaterial({ color: '#d02020' }), crossings.length * 2)
  scene.add(armMesh, armStripe)
  const crossLights = []
  for (const c of crossings) {
    for (const s of [-1, 1]) {
      const px = c.x - s * (c.w / 2 + 1.6), pz = RAIL_Z + s * 6
      addInst('pole', px, 0, pz, 0.35, 5.2, 0.35, '#dddddd')
      addInst('xbuck', px, 4.6, pz, 3.2, 0.5, 0.08, '#f4f4f4', Math.PI / 4)
      addInst('xbuck', px, 4.6, pz, 3.2, 0.5, 0.08, '#f4f4f4', -Math.PI / 4)
      col.addCentered(px, pz, 0.8, 0.8, 'post')
      crossLights.push({ c, x: px - 0.5, y: 3.6, z: pz, phase: 0 }, { c, x: px + 0.5, y: 3.6, z: pz, phase: 1 })
    }
  }
  const crossGlowGeo = new THREE.BufferGeometry()
  const cgPos = new Float32Array(crossLights.length * 3)
  const cgCol = new Float32Array(crossLights.length * 3)
  crossLights.forEach((l, i) => cgPos.set([l.x, l.y, l.z], i * 3))
  crossGlowGeo.setAttribute('position', new THREE.BufferAttribute(cgPos, 3))
  crossGlowGeo.setAttribute('color', new THREE.BufferAttribute(cgCol, 3))

  function setArms() {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler()
    crossings.forEach((c, i) => {
      for (let k = 0; k < 2; k++) {
        const s = k ? 1 : -1
        const px = c.x - s * (c.w / 2 + 1.6), pz = RAIL_Z + s * 6
        const ang = c.armT * (Math.PI / 2 - 0.05)
        const L = c.w / 2 + 1.5
        // arm pivots at the post, swings from straight up to across the lane
        e.set(0, 0, -s * ang)
        q.setFromEuler(e)
        const cx = px + s * Math.sin(ang) * L / 2
        const cy = 3 + Math.cos(ang) * L / 2
        m.compose(new THREE.Vector3(cx, cy, pz + s * 0.4), q, new THREE.Vector3(0.28, L, 0.18))
        armMesh.setMatrixAt(i * 2 + k, m)
        m.compose(new THREE.Vector3(cx, cy, pz + s * 0.52), q, new THREE.Vector3(0.3, L * 0.3, 0.05))
        armStripe.setMatrixAt(i * 2 + k, m)
      }
    })
    armMesh.instanceMatrix.needsUpdate = true
    armStripe.instanceMatrix.needsUpdate = true
  }
  setArms()

  // ------------------------------------------------------------------ town blocks
  const gridX = []
  for (let x = -12; x <= 12; x++) if (x !== 8) gridX.push(x)
  const isDowntown = (bx, bz) => bx >= -4 && bx <= 4 && (bz === -1 || bz === 0)
  for (let i = 0; i < gridX.length - 1; i++) {
    const x0 = gridX[i] * B, x1 = gridX[i + 1] * B
    for (let bz = -9; bz < 10; bz++) {
      const z0 = bz * B, z1 = (bz + 1) * B
      const innerX0 = x0 + 8, innerX1 = x1 - 8, innerZ0 = z0 + 8, innerZ1 = z1 - 8
      const w = innerX1 - innerX0, d = innerZ1 - innerZ0
      if (w < 10 || d < 10) continue
      const cx = (innerX0 + innerX1) / 2, cz = (innerZ0 + innerZ1) / 2
      const bxIdx = gridX[i]
      if (isDowntown(bxIdx, bz)) {
        // storefronts lining Broadway
        const faceZ = bz === -1 ? innerZ1 : innerZ0
        let x = innerX0
        while (x < innerX1 - 6) {
          const sw = Math.min(rr(7, 12), innerX1 - x)
          const sd = rr(13, 18)
          const sh = rr(7, 13)
          const sz = bz === -1 ? faceZ - sd / 2 : faceZ + sd / 2
          if (free(x + sw / 2, sz, sw - 0.2, sd, 0.5)) {
            building('store', x + sw / 2, sz, sw - 0.2, sd, sh, pick(['#9a4a32', '#b0603a', '#8a5a40', '#c08a5a', '#7a4a3a', '#a89070']))
            if (rand() < 0.6) addGlow('small', x + sw / 2, 3.2, bz === -1 ? faceZ + 0.6 : faceZ - 0.6, pick(['#ff4fa3', '#4ad0ff', '#ffd24a', '#ff6a3a']))
          }
          x += sw
        }
        continue
      }
      const commercial = bz === 2 || bz === 3 || (bz === 6 && bxIdx > 0) || (bz === 7 && bxIdx > 0)
      if (commercial && rand() < 0.75) {
        const sw = rr(14, Math.min(26, w)), sd = rr(10, Math.min(16, d))
        const sz = bz === 2 || bz === 6 ? innerZ1 - sd / 2 : innerZ0 + sd / 2
        if (free(cx, sz, sw, sd, 0.5)) building(rand() < 0.5 ? 'store' : 'metal', cx, sz, sw, sd, rr(5, 8), pick(['#d8d0c0', '#c0b090', '#b8c4c8', '#e0c8a0', '#a0a8b0']))
        continue
      }
      // four houses
      for (const [qx, qz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        if (rand() < 0.12) continue
        const hw = rr(7.5, 9.5), hd = rr(7, 9)
        const hx = cx + qx * w / 4, hz = cz + qz * d / 4
        if (free(hx, hz, hw, hd, 1)) house(hx, hz, hw, hd, 0)
        if (rand() < 0.45) {
          const tx = hx + qx * (hw / 2 + 2.5), tz = hz + rr(-3, 3)
          if (free(tx, tz, 2, 2, 1)) tree(tx, tz, rr(0.8, 1.2))
        }
      }
    }
  }
  // South side, bigger blocks
  for (let bx = -10; bx < 10; bx += 2) {
    for (let bz = 10; bz < 20; bz += 2) {
      const cx = (bx + 1) * B, cz = (bz + 1) * B
      for (let k = 0; k < 9; k++) {
        const hx = cx + rr(-30, 30), hz = cz + rr(-30, 30)
        const hw = rr(8, 10), hd = rr(7, 9)
        if (free(hx, hz, hw, hd, 2)) house(hx, hz, hw, hd, 0)
        else if (free(hx, hz, 2, 2, 2) && rand() < 0.5) tree(hx, hz, rr(0.9, 1.3))
      }
    }
  }

  // Commercial strips along the highways out of town
  function strip(axis, fixed, from, to, side, step) {
    for (let p = from; p < to; p += step * rr(0.8, 1.6)) {
      if (rand() < 0.3) continue
      const w = rr(14, 30), d = rr(12, 20), h = rr(5, 9)
      const off = 13 + d / 2 + rr(4, 12)
      const x = axis === 'x' ? p : fixed + side * off
      const z = axis === 'x' ? fixed + side * off : p
      const type = rand() < 0.55 ? 'metal' : 'store'
      const ww = axis === 'x' ? w : d, dd = axis === 'x' ? d : w
      if (free(x, z, ww, dd, 3)) {
        building(type, x, z, ww, dd, h, pick(['#d8d0c0', '#e8e4dc', '#b8c0c8', '#c8b090', '#7a8a9a', '#a85a40']))
        if (rand() < 0.5) addGlow('small', axis === 'x' ? x : fixed + side * 12, 4, axis === 'x' ? fixed + side * 12 : z, pick(['#ff4fa3', '#4ad0ff', '#ffd24a', '#ff6a3a', '#ffffff']))
        if (rand() < 0.4) parked(axis === 'x' ? x + rr(-6, 6) : fixed + side * (off - d / 2 - 4), axis === 'x' ? fixed + side * (off - d / 2 - 4) : z + rr(-6, 6), axis === 'x' ? Math.PI / 2 : 0)
      }
    }
  }
  strip('x', 3 * B, -31 * B, -13 * B, -1, 44)
  strip('x', 3 * B, -31 * B, -13 * B, 1, 44)
  strip('x', 3 * B, 13 * B, 30 * B, -1, 44)
  strip('x', 3 * B, 13 * B, 30 * B, 1, 44)
  strip('z', 0, 10 * B, 23 * B, -1, 40)
  strip('z', 0, 10 * B, 23 * B, 1, 40)
  strip('x', 7 * B, 12 * B, 30 * B, 1, 50)
  strip('x', 20 * B, -28 * B, 28 * B, -1, 60)
  strip('x', 20 * B, -28 * B, 28 * B, 1, 70)
  strip('z', -10 * B, -14 * B, -9 * B, 1, 50)
  strip('x', -12 * B, -12 * B, 20 * B, 1, 60)

  // Oil tank batteries, farmhouses, hay bales and pumpjacks across the prairie
  const jackSpots = []
  for (let i = 0; i < 400 && jackSpots.length < 52; i++) {
    const x = rr(BOUNDS.minX + 30, BOUNDS.maxX - 30), z = rr(BOUNDS.minZ + 30, BOUNDS.maxZ - 30)
    const inTown = x > -13.5 * B && x < 13.5 * B && z > -10.5 * B && z < 20.5 * B
    if (inTown) continue
    if (free(x, z, 12, 6, 6)) {
      jackSpots.push([x, z, rand() * Math.PI * 2])
      col.addCentered(x, z, 11, 3.5, 'jack')
    }
  }
  for (const [x, z] of jackSpots.slice(0, 26)) {
    // little tank battery next to some jacks
    if (rand() < 0.4) for (let k = 0; k < 2; k++) {
      const tx = x + 14 + k * 5, tz = z + 6
      if (free(tx, tz, 4.2, 4.2, 2)) { addInst('tank', tx, 0, tz, 4, 6, 4, '#d8d4c4'); col.addCentered(tx, tz, 4, 4, 'tank') }
    }
  }
  for (let i = 0; i < 260; i++) {
    const x = rr(BOUNDS.minX, BOUNDS.maxX), z = rr(BOUNDS.minZ, BOUNDS.maxZ)
    const inTown = x > -13 * B && x < 13 * B && z > -10 * B && z < 20 * B
    if (inTown) continue
    const r = rand()
    if (r < 0.06) {
      if (free(x, z, 10, 9, 8)) {
        house(x, z, 10, 9, 0)
        for (let k = 0; k < 4; k++) { const tx = x + rr(-14, 14), tz = z + rr(-14, 14); if (free(tx, tz, 2, 2, 2)) tree(tx, tz, rr(1, 1.5)) }
      }
    } else if (r < 0.45) {
      if (free(x, z, 2.6, 2.6, 4)) { addInst('bale', x, 1.25, z, 2.6, 2.4, 2.6, '#c8a860', Math.PI / 2); col.addCentered(x, z, 2.4, 2.4, 'bale') }
    } else if (r < 0.75) {
      if (free(x, z, 2, 2, 4)) tree(x, z, rr(0.9, 1.6))
    }
  }

  // Street lights along the arterials through town
  for (const rd of ROADS) {
    if (rd.kind !== 'art') continue
    const along = rd.axis === 'x'
    const p0 = along ? rd.a[0] : rd.a[1], p1 = along ? rd.b[0] : rd.b[1]
    const fixed = along ? rd.a[1] : rd.a[0]
    let side = 1
    for (let p = p0 + 20; p < p1 - 10; p += 46) {
      const x = along ? p : fixed + side * (rd.w / 2 + 1.5)
      const z = along ? fixed + side * (rd.w / 2 + 1.5) : p
      const inTown = x > -32 * B && x < 32 * B && z > -13 * B && z < 25 * B
      if (!inTown) continue
      if (col.overlaps(x - 1, z - 1, x + 1, z + 1)) continue
      if (Math.abs(z - RAIL_Z) < 10) continue
      addInst('pole', x, 0, z, 0.35, 9, 0.35, '#6a6a6a')
      const hx = along ? x : x - side * 2, hz = along ? z - side * 2 : z
      addInst('lamphead', hx, 8.9, hz, along ? 0.9 : 4, 0.3, along ? 4 : 0.9, '#fff0c8')
      addGlow('lamp', hx, 8.5, hz, '#ffd9a0')
      col.addCentered(x, z, 0.6, 0.6, 'pole')
      side = -side
    }
  }

  // ------------------------------------------------------------------ build instanced meshes
  const houseT = T.houseTextures(), storeT = T.storeTextures(), metalT = T.metalTextures(), trailerT = T.trailerTextures()
  const winMat = (t, k = 1) => new THREE.MeshLambertMaterial({ map: t.map, emissiveMap: t.emissive, emissive: new THREE.Color(k, k, k) })
  const defs = {
    house: [BOX_UP, winMat(houseT)],
    roof: [CONE4, new THREE.MeshLambertMaterial()],
    store: [BOX_UP, winMat(storeT)],
    metal: [BOX_UP, winMat(metalT)],
    trailer: [BOX_UP, winMat(trailerT)],
    trunk: [CYL6.clone().translate(0, 0.5, 0), new THREE.MeshLambertMaterial()],
    crown: [new THREE.IcosahedronGeometry(0.5, 0).translate(0, 0.5, 0), new THREE.MeshLambertMaterial({ flatShading: true })],
    pole: [BOX_UP, new THREE.MeshLambertMaterial()],
    lamphead: [BOX, new THREE.MeshBasicMaterial()],
    xbuck: [BOX, new THREE.MeshLambertMaterial()],
    flag: [BOX, new THREE.MeshLambertMaterial()],
    tank: [CYL_UP, new THREE.MeshLambertMaterial()],
    pipe: [new THREE.CylinderGeometry(0.5, 0.5, 1, 8).rotateZ(Math.PI / 2), new THREE.MeshLambertMaterial()],
    bale: [new THREE.CylinderGeometry(0.5, 0.5, 1, 12).rotateZ(Math.PI / 2), new THREE.MeshLambertMaterial()],
  }
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), c4 = new THREE.Color(), up = new THREE.Vector3(0, 1, 0)
  for (const [type, list] of Object.entries(inst)) {
    const [geo, mat] = defs[type]
    const im = new THREE.InstancedMesh(geo, mat, list.length)
    list.forEach(([x, y, z, sx, sy, sz, color, ry], i) => {
      q4.setFromAxisAngle(up, ry || 0)
      m4.compose(new THREE.Vector3(x, y, z), q4, new THREE.Vector3(sx, sy, sz))
      im.setMatrixAt(i, m4)
      im.setColorAt(i, c4.set(color))
    })
    im.computeBoundingSphere()
    scene.add(im)
  }

  // Pumpjacks: static frame instanced, walking beams rock every frame
  const frameParts = []
  frameParts.push(part(BOX_UP, '#5a5a5a', 0, 0, 0, 0, 0, 0, 10, 0.6, 2.6))
  frameParts.push(part(BOX_UP, '#2a6a3a', -0.3, 0.6, 0.7, 0.18, 0, 0, 0.4, 5.2, 0.4))
  frameParts.push(part(BOX_UP, '#2a6a3a', -0.3, 0.6, -0.7, -0.18, 0, 0, 0.4, 5.2, 0.4))
  frameParts.push(part(BOX_UP, '#2a6a3a', 2.6, 0.6, 0, 0, 0, 0, 1.6, 1.8, 1.6))
  frameParts.push(part(BOX_UP, '#777', -4.6, 0, 0, 0, 0, 0, 0.6, 1.6, 0.6)) // wellhead
  const frameGeo = merge(frameParts)
  const beamParts = []
  beamParts.push(part(BOX, '#2a6a3a', 0, 0, 0, 0, 0, 0, 8.4, 0.6, 0.5))
  beamParts.push(part(BOX, '#2a6a3a', -4.4, -0.6, 0, 0, 0, 0, 0.9, 2.2, 0.7)) // horse head
  beamParts.push(part(BOX, '#3a3a3a', 3.4, -1.6, 0, 0, 0, 0, 1.6, 1.6, 1.2)) // counterweight
  const beamGeo = merge(beamParts)
  const jackFrames = new THREE.InstancedMesh(frameGeo, vcMat, jackSpots.length)
  const jackBeams = new THREE.InstancedMesh(beamGeo, vcMat, jackSpots.length)
  jackSpots.forEach(([x, z, ry], i) => {
    q4.setFromAxisAngle(up, ry)
    m4.compose(new THREE.Vector3(x, 0, z), q4, new THREE.Vector3(1, 1, 1))
    jackFrames.setMatrixAt(i, m4)
  })
  scene.add(jackFrames, jackBeams)
  jackFrames.computeBoundingSphere()

  // parking lots
  if (lots.length) {
    const lg = quadGeo(lots, 0.04, 16)
    scene.add(new THREE.Mesh(lg, asphaltMat))
  }

  // Glow sprites
  const glowTex = T.glowTexture()
  const glowSizes = { small: 3.2, lamp: 7, big: 16 }
  for (const [k, arr] of Object.entries(glow)) {
    if (!arr.length) continue
    const g = new THREE.BufferGeometry()
    const pos = [], colr = []
    for (let i = 0; i < arr.length; i += 6) { pos.push(arr[i], arr[i + 1], arr[i + 2]); colr.push(arr[i + 3], arr[i + 4], arr[i + 5]) }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3))
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: glowSizes[k], map: glowTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: k === 'big' ? 0.55 : 0.9, fog: false }))
    scene.add(pts)
  }
  const crossPts = new THREE.Points(crossGlowGeo, new THREE.PointsMaterial({ size: 3.5, map: glowTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))
  scene.add(crossPts)

  // ------------------------------------------------------------------ per frame
  const tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler()
  function update(t, dt) {
    sky.position.copy(scene.userData.camPos || sky.position)
    for (let i = 0; i < jackSpots.length; i++) {
      const [x, z, ry] = jackSpots[i]
      const a = Math.sin(t * 1.6 + i * 1.7) * 0.32
      tmpE.set(0, ry, a, 'YXZ')
      tmpQ.setFromEuler(tmpE)
      m4.compose(new THREE.Vector3(x - 0.3 * Math.cos(ry), 6.0, z + 0.3 * Math.sin(ry)), tmpQ, new THREE.Vector3(1, 1, 1))
      jackBeams.setMatrixAt(i, m4)
    }
    jackBeams.instanceMatrix.needsUpdate = true
    if (jackBeams.boundingSphere === null) jackBeams.computeBoundingSphere()
    for (const b of blades) b.rotation.z += dt * 0.9
    // crossing arms ease toward their target
    let armsMoved = false
    for (const c of crossings) {
      const target = c.down ? 1 : 0
      if (c.armT !== target) {
        c.armT += Math.sign(target - c.armT) * Math.min(Math.abs(target - c.armT), dt * 0.8)
        armsMoved = true
      }
    }
    if (armsMoved) setArms()
    const blink = Math.floor(t * 2.2) % 2
    crossLights.forEach((l, i) => {
      const on = l.c.down && (blink === l.phase)
      cgCol[i * 3] = on ? 1 : 0.08
      cgCol[i * 3 + 1] = on ? 0.1 : 0.02
      cgCol[i * 3 + 2] = on ? 0.05 : 0.02
    })
    crossGlowGeo.attributes.color.needsUpdate = true
  }

  return { update, crossings, inLake, barMeshes, lots }
}
