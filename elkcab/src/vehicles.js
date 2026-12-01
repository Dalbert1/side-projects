import * as THREE from 'three'
import { part, merge, vcMat, vcMatGlow, BOX, BOX_UP, CYL, WHEEL, CONE } from './geom.js'

const DARK = '#1b1b1f'
const GLASS = '#25303a'
const CHROME = '#b8b8b8'

function wheels(parts, xs, zs, r, w) {
  for (const x of xs) for (const z of zs) parts.push(part(WHEEL, DARK, x, r, z, 0, 0, 0, w, r * 2, r * 2))
}

function group(body, glow) {
  const g = new THREE.Group()
  g.add(new THREE.Mesh(merge(body), vcMat))
  if (glow.length) g.add(new THREE.Mesh(merge(glow), vcMatGlow))
  return g
}

// Oilfield pickup, forward is +z
export function makePickup(color, opts = {}) {
  const b = [], gl = []
  b.push(part(BOX, color, 0, 1.05, 0.2, 0, 0, 0, 2.2, 0.9, 5.4)) // lower body
  b.push(part(BOX, color, 0, 1.95, 0.55, 0, 0, 0, 2.05, 0.95, 2.2)) // cab
  b.push(part(BOX, GLASS, 0, 2.0, 1.68, -0.35, 0, 0, 1.9, 0.75, 0.08)) // windshield
  b.push(part(BOX, GLASS, 0, 2.0, -0.56, 0, 0, 0, 1.9, 0.6, 0.05))
  b.push(part(BOX, GLASS, 1.04, 2.0, 0.55, 0, 0, 0, 0.04, 0.6, 1.8))
  b.push(part(BOX, GLASS, -1.04, 2.0, 0.55, 0, 0, 0, 0.04, 0.6, 1.8))
  b.push(part(BOX, '#2a2a2a', 0, 1.55, -1.55, 0, 0, 0, 2.0, 0.12, 2.1)) // bed floor shadow
  b.push(part(BOX, CHROME, 0, 0.75, 2.92, 0, 0, 0, 2.2, 0.35, 0.2)) // bumper
  b.push(part(BOX, CHROME, 0, 0.75, -2.5, 0, 0, 0, 2.2, 0.3, 0.2))
  if (opts.rack) {
    b.push(part(BOX, '#444', 0.95, 2.6, -1.6, 0, 0, 0, 0.1, 1.4, 0.1))
    b.push(part(BOX, '#444', -0.95, 2.6, -1.6, 0, 0, 0, 0.1, 1.4, 0.1))
    b.push(part(BOX, '#444', 0, 3.3, -1.6, 0, 0, 0, 2.0, 0.1, 0.1))
  }
  if (opts.beacon) gl.push(part(BOX, '#ffae00', 0, 2.5, 0.55, 0, 0, 0, 0.9, 0.18, 0.25))
  wheels(b, [-1.0, 1.0], [-1.7, 1.75], 0.48, 0.38)
  gl.push(part(BOX, '#fff5d0', 0.75, 1.15, 2.91, 0, 0, 0, 0.42, 0.22, 0.06))
  gl.push(part(BOX, '#fff5d0', -0.75, 1.15, 2.91, 0, 0, 0, 0.42, 0.22, 0.06))
  gl.push(part(BOX, '#ff2a1a', 0.85, 1.25, -2.46, 0, 0, 0, 0.3, 0.3, 0.05))
  gl.push(part(BOX, '#ff2a1a', -0.85, 1.25, -2.46, 0, 0, 0, 0.3, 0.3, 0.05))
  const g = group(b, gl)
  g.userData = { radius: 2.5, len: 5.6 }
  return g
}

// Semi with a trailer. kind: 'box' | 'tank' | 'flat'
export function makeSemi(color, kind = 'box') {
  const b = [], gl = []
  // tractor
  b.push(part(BOX, color, 0, 1.6, 6.2, 0, 0, 0, 2.5, 1.9, 3.6))
  b.push(part(BOX, color, 0, 2.9, 5.6, 0, 0, 0, 2.5, 1.3, 2.4))
  b.push(part(BOX, GLASS, 0, 3.0, 6.83, -0.12, 0, 0, 2.3, 0.9, 0.08))
  b.push(part(BOX, CHROME, 0, 0.9, 8.05, 0, 0, 0, 2.6, 0.5, 0.25))
  b.push(part(CYL, CHROME, 1.1, 3.7, 4.6, 0, 0, 0, 0.22, 2.2, 0.22)) // stack
  b.push(part(BOX, DARK, 0, 1.0, 3.4, 0, 0, 0, 2.2, 0.5, 2.2))
  wheels(b, [-1.1, 1.1], [7.0, 4.4, 3.3], 0.6, 0.45)
  // trailer
  if (kind === 'tank') {
    b.push(part(CYL, '#d5d7d8', 0, 2.5, -2.2, Math.PI / 2, 0, 0, 2.4, 10.5, 2.4))
    b.push(part(BOX, '#555', 0, 1.25, -2.2, 0, 0, 0, 1.4, 0.3, 10.5))
  } else if (kind === 'flat') {
    b.push(part(BOX, '#3a3a3a', 0, 1.5, -2.2, 0, 0, 0, 2.5, 0.3, 11))
    for (let i = 0; i < 6; i++) b.push(part(CYL, '#7a6a5a', -0.9 + (i % 3) * 0.9, 2.0 + Math.floor(i / 3) * 0.75, -2.2, Math.PI / 2, 0, 0, 0.7, 10.6, 0.7))
  } else {
    b.push(part(BOX, '#e8e6e0', 0, 2.65, -2.2, 0, 0, 0, 2.55, 3.1, 11))
  }
  wheels(b, [-1.1, 1.1], [-5.6, -6.8], 0.6, 0.45)
  gl.push(part(BOX, '#fff5d0', 0.85, 1.3, 8.0, 0, 0, 0, 0.45, 0.3, 0.06))
  gl.push(part(BOX, '#fff5d0', -0.85, 1.3, 8.0, 0, 0, 0, 0.45, 0.3, 0.06))
  gl.push(part(BOX, '#ffae00', 0, 3.6, 6.4, 0, 0, 0, 1.6, 0.1, 0.1))
  gl.push(part(BOX, '#ff2a1a', 1.0, 1.1, -7.75, 0, 0, 0, 0.3, 0.3, 0.05))
  gl.push(part(BOX, '#ff2a1a', -1.0, 1.1, -7.75, 0, 0, 0, 0.3, 0.3, 0.05))
  const g = group(b, gl)
  g.userData = { radius: 2.8, len: 16 }
  return g
}

export function makeLoco() {
  const b = [], gl = []
  b.push(part(BOX, '#e0662a', 0, 2.6, 0, 0, 0, 0, 3.0, 3.2, 17))
  b.push(part(BOX, '#e0662a', 0, 4.6, 5.6, 0, 0, 0, 3.0, 1.2, 4.0))
  b.push(part(BOX, '#202020', 0, 4.7, 7.62, 0, 0, 0, 2.6, 0.7, 0.05))
  b.push(part(BOX, '#1c1c1c', 0, 0.75, 0, 0, 0, 0, 2.6, 1.0, 16))
  b.push(part(BOX, '#f0e8d0', 0, 2.2, 8.52, 0, 0, 0, 3.0, 0.5, 0.06))
  gl.push(part(BOX, '#fff8d8', 0, 4.3, 7.7, 0, 0, 0, 0.8, 0.4, 0.1))
  gl.push(part(BOX, '#fff8d8', 0, 4.3, -8.55, 0, 0, 0, 0.8, 0.4, 0.1))
  return group(b, gl)
}

export function makeHopper(color) {
  const b = []
  b.push(part(BOX, color, 0, 2.9, 0, 0, 0, 0, 3.0, 3.6, 15))
  for (const z of [-4.5, 0, 4.5]) b.push(part(CONE, color, 0, 0.6, z, Math.PI, 0, 0, 2.8, 1.2, 2.8))
  b.push(part(BOX, '#1c1c1c', 0, 0.7, 0, 0, 0, 0, 2.2, 0.6, 14))
  return group(b, [])
}

// The cab. Mustard yellow 90s sedan with steer horns on the hood.
export function makeCab(sideTex, roofTex) {
  const g = new THREE.Group()
  const YEL = '#f2b519'
  const b = [], gl = []
  b.push(part(BOX, YEL, 0, 0.95, 0, 0, 0, 0, 2.1, 0.75, 5.2))
  b.push(part(BOX, YEL, 0, 1.65, -0.3, 0, 0, 0, 1.9, 0.7, 2.6))
  b.push(part(BOX, GLASS, 0, 1.68, 1.08, -0.6, 0, 0, 1.8, 0.85, 0.06))
  b.push(part(BOX, GLASS, 0, 1.68, -1.67, 0.6, 0, 0, 1.8, 0.8, 0.06))
  b.push(part(BOX, GLASS, 0.96, 1.7, -0.3, 0, 0, 0, 0.04, 0.5, 2.3))
  b.push(part(BOX, GLASS, -0.96, 1.7, -0.3, 0, 0, 0, 0.04, 0.5, 2.3))
  b.push(part(BOX, CHROME, 0, 0.72, 2.66, 0, 0, 0, 2.15, 0.3, 0.2))
  b.push(part(BOX, CHROME, 0, 0.72, -2.66, 0, 0, 0, 2.15, 0.3, 0.2))
  b.push(part(BOX, '#2a2a2a', 0, 1.33, 2.0, 0, 0, 0, 1.6, 0.04, 0.9)) // hood scoop shadow
  // steer horns on the hood
  b.push(part(BOX, '#5a3a22', 0, 1.42, 1.9, 0, 0, 0, 0.5, 0.14, 0.3))
  for (const s of [-1, 1]) {
    b.push(part(CYL, '#efe6cf', s * 0.6, 1.5, 1.9, 0, 0, s * Math.PI / 2, 0.16, 0.9, 0.16))
    b.push(part(CONE, '#efe6cf', s * 1.05, 1.5, 1.9, 0, 0, -s * 0.5, 0.14, 0.7, 0.14))
  }
  // cowboy driver: head and a big hat
  b.push(part(BOX, '#d6a37a', 0.42, 1.78, 0.1, 0, 0, 0, 0.38, 0.42, 0.38))
  b.push(part(CYL, '#6b4423', 0.42, 2.03, 0.1, 0, 0, 0, 0.95, 0.06, 0.95))
  b.push(part(CYL, '#6b4423', 0.42, 2.17, 0.1, 0, 0, 0, 0.45, 0.28, 0.5))
  wheels(b, [-0.98, 0.98], [-1.6, 1.65], 0.42, 0.34)
  gl.push(part(BOX, '#fff5d0', 0.7, 1.0, 2.61, 0, 0, 0, 0.45, 0.22, 0.06))
  gl.push(part(BOX, '#fff5d0', -0.7, 1.0, 2.61, 0, 0, 0, 0.45, 0.22, 0.06))
  gl.push(part(BOX, '#ff2a1a', 0.8, 1.1, -2.61, 0, 0, 0, 0.35, 0.22, 0.06))
  gl.push(part(BOX, '#ff2a1a', -0.8, 1.1, -2.61, 0, 0, 0, 0.35, 0.22, 0.06))
  g.add(new THREE.Mesh(merge(b), vcMat))
  g.add(new THREE.Mesh(merge(gl), vcMatGlow))
  // side decals
  const sideMat = new THREE.MeshLambertMaterial({ map: sideTex })
  const side = new THREE.PlaneGeometry(4.4, 0.72)
  const l = new THREE.Mesh(side, sideMat)
  l.position.set(1.056, 0.95, 0.05)
  l.rotation.y = Math.PI / 2
  const r = new THREE.Mesh(side, sideMat)
  r.position.set(-1.056, 0.95, 0.05)
  r.rotation.y = -Math.PI / 2
  g.add(l, r)
  // roof sign, glows
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.42, 0.5), new THREE.MeshBasicMaterial({ map: roofTex }))
  roof.position.set(0, 2.22, -0.4)
  g.add(roof)
  // back seat passenger, shown while carrying a fare
  const pb = []
  pb.push(part(BOX, '#d6a37a', -0.4, 1.74, -1.1, 0, 0, 0, 0.36, 0.4, 0.36))
  pb.push(part(CYL, '#f4f4f4', -0.4, 2.0, -1.1, 0, 0, 0, 0.5, 0.2, 0.52))
  const pax = new THREE.Mesh(merge(pb), vcMat)
  pax.visible = false
  g.add(pax)
  g.userData.passenger = pax
  return g
}

// Roughneck standing on the curb waiting for a ride
export function makePerson(shirt, hat, hard) {
  const b = []
  b.push(part(BOX, '#2d3a55', -0.22, 0.5, 0, 0, 0, 0, 0.32, 1.0, 0.34)) // legs
  b.push(part(BOX, '#2d3a55', 0.22, 0.5, 0, 0, 0, 0, 0.32, 1.0, 0.34))
  b.push(part(BOX, shirt, 0, 1.45, 0, 0, 0, 0, 0.95, 1.0, 0.5)) // coveralls / shirt
  b.push(part(BOX, '#cfd2d0', 0, 1.2, 0.26, 0, 0, 0, 0.9, 0.08, 0.02)) // reflective stripe
  b.push(part(BOX, '#d6a37a', 0, 2.17, 0, 0, 0, 0, 0.44, 0.46, 0.44)) // head
  if (hard) {
    b.push(part(SPH(), hat, 0, 2.42, 0, 0, 0, 0, 0.56, 0.36, 0.6))
    b.push(part(BOX, hat, 0, 2.38, 0.18, 0, 0, 0, 0.6, 0.05, 0.42))
  } else {
    b.push(part(CYL, hat, 0, 2.42, 0, 0, 0, 0, 1.05, 0.06, 1.05))
    b.push(part(CYL, hat, 0, 2.58, 0, 0, 0, 0, 0.5, 0.32, 0.56))
  }
  b.push(part(BOX, shirt, -0.6, 1.5, 0, 0, 0, 0, 0.24, 0.9, 0.28)) // left arm down
  const body = new THREE.Mesh(merge(b), vcMat)
  // right arm waves, with a tall boy can
  const a = []
  a.push(part(BOX, shirt, 0, 0.42, 0, 0, 0, 0, 0.24, 0.9, 0.28))
  a.push(part(CYL, '#c8ccd2', 0, 0.95, 0.05, 0, 0, 0, 0.2, 0.36, 0.2))
  const arm = new THREE.Mesh(merge(a), vcMat)
  arm.position.set(0.6, 1.88, 0)
  const g = new THREE.Group()
  g.add(body, arm)
  g.userData.arm = arm
  return g
}

let _sph = null
function SPH() {
  if (!_sph) _sph = new THREE.SphereGeometry(0.5, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2)
  return _sph
}
