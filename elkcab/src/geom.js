import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const _m = new THREE.Matrix4()
const _q = new THREE.Quaternion()
const _e = new THREE.Euler()
const _c = new THREE.Color()

// A colored, transformed piece of a merged model
export function part(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone()
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k)
  _e.set(rx, ry, rz)
  _q.setFromEuler(_e)
  _m.compose(new THREE.Vector3(x, y, z), _q, new THREE.Vector3(sx, sy, sz))
  g.applyMatrix4(_m)
  _c.set(color)
  const n = g.attributes.position.count
  const cols = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    cols[i * 3] = _c.r
    cols[i * 3 + 1] = _c.g
    cols[i * 3 + 2] = _c.b
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3))
  return g
}

export function merge(parts) {
  const g = mergeGeometries(parts, false)
  for (const p of parts) p.dispose()
  return g
}

export const vcMat = new THREE.MeshLambertMaterial({ vertexColors: true })
export const vcMatGlow = new THREE.MeshBasicMaterial({ vertexColors: true })

export function mergedMesh(parts, mat = vcMat) {
  return new THREE.Mesh(merge(parts), mat)
}

// Shared unit geometries
export const BOX = new THREE.BoxGeometry(1, 1, 1)
export const BOX_UP = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)
export const CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 12)
export const CYL_UP = new THREE.CylinderGeometry(0.5, 0.5, 1, 12).translate(0, 0.5, 0)
export const CYL6 = new THREE.CylinderGeometry(0.5, 0.5, 1, 6)
export const CONE4 = new THREE.ConeGeometry(0.7071, 1, 4).rotateY(Math.PI / 4).translate(0, 0.5, 0)
export const CONE = new THREE.ConeGeometry(0.5, 1, 10).translate(0, 0.5, 0)
export const SPHERE = new THREE.IcosahedronGeometry(0.5, 1)
export const WHEEL = new THREE.CylinderGeometry(0.5, 0.5, 1, 12).rotateZ(Math.PI / 2)
