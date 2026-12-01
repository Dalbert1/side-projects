import * as THREE from 'three'
import './style.css'
import { Colliders } from './collide.js'
import { buildWorld } from './world.js'
import { Cab } from './car.js'
import { Traffic } from './traffic.js'
import { Hud } from './hud.js'
import { Input } from './input.js'
import { Audio } from './audio.js'
import { Game } from './game.js'

const host = document.getElementById('canvas-host')
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75))
renderer.outputColorSpace = THREE.SRGBColorSpace
host.appendChild(renderer.domElement)

const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(62, 1, 0.5, 3000)

function resize() {
  const w = window.innerWidth, h = window.innerHeight
  renderer.setSize(w, h)
  camera.aspect = w / h
  // portrait phones get a wider view so you can see the road
  camera.userData.baseFov = w < h ? 74 : 60
  camera.updateProjectionMatrix()
}
window.addEventListener('resize', resize)
resize()

const col = new Colliders()
const world = buildWorld(scene, col)
const cab = new Cab(scene)
const traffic = new Traffic(scene, world)
const hud = new Hud()
const input = new Input()
const audio = new Audio()
const game = new Game(scene, cab, traffic, hud, audio)

cab.reset(3.3, 104, Math.PI)
document.getElementById('loading').remove()

// ---------------------------------------------------------------- menus
const $ = (id) => document.getElementById(id)
$('title-best').textContent = '$' + game.best
let paused = false
function startShift() {
  audio.unlock()
  audio.radioOn(true)
  $('title').classList.add('hidden')
  $('over').classList.add('hidden')
  $('pause').classList.add('hidden')
  paused = false
  hud.show(true)
  game.start()
  camSnap = true
}
$('start-btn').addEventListener('click', startShift)
$('again-btn').addEventListener('click', startShift)
$('pause-btn').addEventListener('click', () => {
  if (game.state !== 'play') return
  paused = true
  $('pause').classList.remove('hidden')
})
$('resume-btn').addEventListener('click', () => { paused = false; $('pause').classList.add('hidden') })
$('quit-btn').addEventListener('click', () => {
  paused = false
  $('pause').classList.add('hidden')
  game.clock = 0
})
const muteBtn = $('mute-btn')
const syncMute = () => { muteBtn.textContent = 'SOUND: ' + (audio.muted ? 'OFF' : 'ON') }
syncMute()
muteBtn.addEventListener('click', () => { audio.setMuted(!audio.muted); syncMute() })
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.state === 'play') { paused = true; $('pause').classList.remove('hidden') }
})
window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (game.state !== 'play') return
    paused = !paused
    $('pause').classList.toggle('hidden', !paused)
  }
  if (e.code === 'Enter' && game.state !== 'play') startShift()
})

// ---------------------------------------------------------------- camera
let camSnap = true
const camPos = new THREE.Vector3()
const camLook = new THREE.Vector3()
let camH = 0
function updateCamera(dt) {
  // lag behind the heading so turns feel swingy, but not when reversing
  let d = cab.h - camH
  while (d > Math.PI) d -= Math.PI * 2
  while (d < -Math.PI) d += Math.PI * 2
  camH += d * Math.min(1, dt * (cab.fwd < -3 ? 1.5 : 4.5))
  if (cab.justReset) { camSnap = true; cab.justReset = false }
  if (camSnap) camH = cab.h
  const fx = Math.sin(camH), fz = Math.cos(camH)
  const sp = cab.speed
  const back = 11 + sp * 0.06
  const up = 5.0 + sp * 0.02
  const tx = cab.x - fx * back, tz = cab.z - fz * back, ty = cab.y + up
  const k = camSnap ? 1 : Math.min(1, dt * 8)
  camPos.x += (tx - camPos.x) * k
  camPos.y += (ty - camPos.y) * k
  camPos.z += (tz - camPos.z) * k
  camLook.set(cab.x + fx * 7, cab.y + 1.6, cab.z + fz * 7)
  camera.position.copy(camPos)
  camera.lookAt(camLook)
  const fov = camera.userData.baseFov + Math.min(14, sp * 0.3)
  if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 3); camera.updateProjectionMatrix() }
  scene.userData.camPos = camera.position
  camSnap = false
}

// ---------------------------------------------------------------- loop
const clock = new THREE.Clock()
let t = 0
const idle = { steer: 0, gas: false, brake: false }
function frame() {
  requestAnimationFrame(frame)
  const dt = Math.min(clock.getDelta(), 1 / 25)
  if (paused || window.__manual) { audio.engine(0, false, false); return }
  t += dt
  const playing = game.state === 'play'
  const inp = playing ? input.read() : idle
  // attract mode: idle cab parked downtown with the camera slowly orbiting
  const events = cab.update(dt, inp, col, world)
  const tev = traffic.update(dt, cab, t)
  for (const e of tev) events.push(e)
  game.update(dt, events)
  world.update(t, dt)
  if (playing) {
    updateCamera(dt)
    hud.update(dt, game, cab)
  } else {
    const a = t * 0.08
    camera.position.set(cab.x + Math.sin(a) * 34, 14, cab.z + Math.cos(a) * 34)
    camera.lookAt(cab.x, 3, cab.z)
    scene.userData.camPos = camera.position
  }
  const ov = window.__camOverride
  if (ov) { camera.position.set(...ov.pos); camera.lookAt(...ov.look); scene.userData.camPos = camera.position }
  audio.engine(cab.speed, inp.gas, playing)
  renderer.render(scene, camera)
}
frame()

// test hook
window.__cab = { game, cab, traffic, world, col, input, renderer, scene, camera }
