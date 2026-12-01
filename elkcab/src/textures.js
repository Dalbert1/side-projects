import * as THREE from 'three'

// Seeded random so Elk City looks the same every time you play
export function rng(seed) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function canvas(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')]
}

function tex(c, repeat) {
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping
  }
  return t
}

function speckle(g, w, h, n, colors, size, r) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[Math.floor(r() * colors.length)]
    const s = size * (0.5 + r())
    g.fillRect(r() * w, r() * h, s, s)
  }
}

// Red dirt and winter wheat, the colors of Beckham County
export function prairieTexture() {
  const r = rng(11)
  const [c, g] = canvas(512, 512)
  g.fillStyle = '#8d6a3e'
  g.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 70; i++) {
    const x = r() * 512, y = r() * 512, rad = 30 + r() * 90
    const grd = g.createRadialGradient(x, y, 0, x, y, rad)
    const col = r() < 0.5 ? 'rgba(150,72,40,0.35)' : r() < 0.6 ? 'rgba(108,122,58,0.35)' : 'rgba(170,140,90,0.3)'
    grd.addColorStop(0, col)
    grd.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = grd
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2)
  }
  speckle(g, 512, 512, 9000, ['#7a5530', '#a0784a', '#6d7a3a', '#94502e', '#b39466'], 2, r)
  const t = tex(c, true)
  return t
}

export function asphaltTexture() {
  const r = rng(5)
  const [c, g] = canvas(256, 256)
  g.fillStyle = '#3a3a3e'
  g.fillRect(0, 0, 256, 256)
  speckle(g, 256, 256, 5000, ['#323236', '#45454a', '#2c2c30', '#4d4b4a'], 1.5, r)
  // a few tar snakes
  g.strokeStyle = 'rgba(15,15,18,0.55)'
  g.lineWidth = 2
  for (let i = 0; i < 6; i++) {
    g.beginPath()
    let x = r() * 256, y = r() * 256
    g.moveTo(x, y)
    for (let k = 0; k < 6; k++) {
      x += (r() - 0.5) * 50
      y += (r() - 0.5) * 50
      g.lineTo(x, y)
    }
    g.stroke()
  }
  return tex(c, true)
}

export function dirtRoadTexture() {
  const r = rng(9)
  const [c, g] = canvas(256, 256)
  g.fillStyle = '#9c5a34'
  g.fillRect(0, 0, 256, 256)
  speckle(g, 256, 256, 6000, ['#8a4c2a', '#b06a40', '#7a4224', '#c08050'], 2, r)
  g.fillStyle = 'rgba(60,30,15,0.25)'
  g.fillRect(50, 0, 40, 256)
  g.fillRect(166, 0, 40, 256)
  return tex(c, true)
}

// Dashed center line strip, repeats along the road
export function lineTexture(color, dashed, double) {
  const [c, g] = canvas(32, 128)
  g.clearRect(0, 0, 32, 128)
  g.fillStyle = color
  const len = dashed ? 64 : 128
  if (double) {
    g.fillRect(6, 0, 7, len)
    g.fillRect(19, 0, 7, len)
  } else {
    g.fillRect(11, 0, 10, len)
  }
  const t = tex(c, true)
  return t
}

// House siding with two windows and a door. Emissive map lights the windows at dusk.
export function houseTextures() {
  const [c, g] = canvas(128, 64)
  g.fillStyle = '#ffffff'
  g.fillRect(0, 0, 128, 64)
  g.fillStyle = 'rgba(0,0,0,0.07)'
  for (let y = 0; y < 64; y += 5) g.fillRect(0, y, 128, 1)
  const win = (x) => {
    g.fillStyle = '#2b2a35'
    g.fillRect(x, 22, 18, 16)
    g.fillStyle = '#eee'
    g.fillRect(x + 8, 22, 2, 16)
    g.fillRect(x, 29, 18, 2)
  }
  win(14); win(96)
  g.fillStyle = '#5a3a26'
  g.fillRect(56, 26, 16, 38)
  const [ce, ge] = canvas(128, 64)
  ge.fillStyle = '#000'
  ge.fillRect(0, 0, 128, 64)
  ge.fillStyle = '#ffb35a'
  ge.fillRect(14, 22, 18, 16)
  ge.fillStyle = '#7a4a20'
  ge.fillRect(96, 22, 18, 16)
  return { map: tex(c), emissive: tex(ce) }
}

export function storeTextures() {
  const [c, g] = canvas(128, 128)
  g.fillStyle = '#ffffff'
  g.fillRect(0, 0, 128, 128)
  g.fillStyle = 'rgba(0,0,0,0.12)'
  for (let y = 0; y < 128; y += 6) for (let x = (y / 6) % 2 ? 0 : 6; x < 128; x += 12) g.fillRect(x, y, 11, 1)
  g.fillStyle = 'rgba(0,0,0,0.2)'
  g.fillRect(0, 0, 128, 6)
  // upstairs windows
  g.fillStyle = '#2c2a33'
  for (const x of [14, 50, 86]) g.fillRect(x, 22, 24, 22)
  // awning and storefront glass
  g.fillStyle = '#6d2020'
  g.fillRect(0, 62, 128, 10)
  g.fillStyle = '#23222b'
  g.fillRect(8, 76, 70, 44)
  g.fillRect(88, 80, 30, 48)
  const [ce, ge] = canvas(128, 128)
  ge.fillStyle = '#000'
  ge.fillRect(0, 0, 128, 128)
  ge.fillStyle = '#ffc070'
  ge.fillRect(8, 76, 70, 44)
  ge.fillStyle = '#c08040'
  ge.fillRect(50, 22, 24, 22)
  return { map: tex(c), emissive: tex(ce) }
}

export function metalTextures() {
  const [c, g] = canvas(128, 64)
  g.fillStyle = '#ffffff'
  g.fillRect(0, 0, 128, 64)
  for (let x = 0; x < 128; x += 4) {
    g.fillStyle = x % 8 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.1)'
    g.fillRect(x, 0, 2, 64)
  }
  g.fillStyle = 'rgba(0,0,0,0.35)'
  g.fillRect(40, 20, 48, 44) // roll-up door
  g.fillStyle = 'rgba(0,0,0,0.15)'
  for (let y = 22; y < 64; y += 4) g.fillRect(40, y, 48, 1)
  g.fillStyle = '#2a2a30'
  g.fillRect(100, 34, 10, 30)
  const [ce, ge] = canvas(128, 64)
  ge.fillStyle = '#000'
  ge.fillRect(0, 0, 128, 64)
  ge.fillStyle = '#ffe2a0'
  ge.fillRect(100, 26, 10, 4) // light over the man door
  return { map: tex(c), emissive: tex(ce) }
}

export function trailerTextures() {
  const [c, g] = canvas(128, 32)
  g.fillStyle = '#ffffff'
  g.fillRect(0, 0, 128, 32)
  g.fillStyle = 'rgba(0,0,0,0.08)'
  for (let y = 0; y < 32; y += 3) g.fillRect(0, y, 128, 1)
  g.fillStyle = '#2b2b33'
  for (const x of [10, 40, 80, 108]) g.fillRect(x, 10, 12, 9)
  g.fillStyle = '#6a6a70'
  g.fillRect(60, 8, 10, 24)
  const [ce, ge] = canvas(128, 32)
  ge.fillStyle = '#000'
  ge.fillRect(0, 0, 128, 32)
  ge.fillStyle = '#ffd08a'
  for (const x of [10, 80]) ge.fillRect(x, 10, 12, 9)
  ge.fillStyle = '#9fc8ff'
  ge.fillRect(108, 10, 12, 9) // somebody watching TV
  return { map: tex(c), emissive: tex(ce) }
}

// Neon sign. lines = ['COUNTRY', 'PALACE']
export function signTexture(lines, color, glow, opts = {}) {
  const w = opts.w || 512, h = opts.h || 256
  const [c, g] = canvas(w, h)
  g.fillStyle = opts.bg || '#140a08'
  g.fillRect(0, 0, w, h)
  g.strokeStyle = glow
  g.lineWidth = 8
  g.shadowColor = glow
  g.shadowBlur = 18
  g.strokeRect(12, 12, w - 24, h - 24)
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  const n = lines.length
  lines.forEach((ln, i) => {
    let size = opts.size || Math.floor((h - 50) / n * 0.82)
    g.font = `${size}px ${opts.font || 'Rye, Georgia, serif'}`
    while (g.measureText(ln).width > w - 60 && size > 10) {
      size -= 2
      g.font = `${size}px ${opts.font || 'Rye, Georgia, serif'}`
    }
    const y = 25 + (h - 50) * (i + 0.5) / n
    g.shadowBlur = 24
    g.fillStyle = color
    g.fillText(ln, w / 2, y)
    g.shadowBlur = 0
    g.fillStyle = 'rgba(255,255,240,0.55)'
    g.fillText(ln, w / 2, y)
  })
  const t = tex(c)
  return t
}

// Soft round glow for street lights and neon halos
export function glowTexture() {
  const [c, g] = canvas(64, 64)
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  grd.addColorStop(0, 'rgba(255,255,255,1)')
  grd.addColorStop(0.25, 'rgba(255,255,255,0.55)')
  grd.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grd
  g.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(c)
}

export function route66Texture() {
  const [c, g] = canvas(256, 256)
  g.clearRect(0, 0, 256, 256)
  g.fillStyle = '#f4efe2'
  g.beginPath()
  g.moveTo(28, 30); g.lineTo(228, 30); g.quadraticCurveTo(236, 120, 200, 180)
  g.quadraticCurveTo(160, 230, 128, 246); g.quadraticCurveTo(96, 230, 56, 180)
  g.quadraticCurveTo(20, 120, 28, 30); g.closePath(); g.fill()
  g.lineWidth = 10
  g.strokeStyle = '#151515'
  g.stroke()
  g.fillStyle = '#151515'
  g.textAlign = 'center'
  g.font = 'bold 34px Arial'
  g.fillText('U.S.', 128, 72)
  g.font = 'bold 30px Arial'
  g.fillText('ROUTE', 128, 110)
  g.font = 'bold 92px Arial'
  g.fillText('66', 128, 196)
  return tex(c)
}

export function waterTowerTexture() {
  const [c, g] = canvas(512, 128)
  g.fillStyle = '#d9dde0'
  g.fillRect(0, 0, 512, 128)
  g.fillStyle = '#20406a'
  g.font = 'bold 64px Arial'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText('ELK CITY', 128, 64)
  g.fillText('ELK CITY', 384, 64)
  return tex(c)
}

export function cabSideTexture() {
  const [c, g] = canvas(256, 64)
  g.fillStyle = '#f2b519'
  g.fillRect(0, 0, 256, 64)
  // checker stripe
  for (let x = 0; x < 256; x += 8) {
    g.fillStyle = (x / 8) % 2 ? '#111' : '#f2b519'
    g.fillRect(x, 40, 8, 6)
    g.fillStyle = (x / 8) % 2 ? '#f2b519' : '#111'
    g.fillRect(x, 46, 8, 6)
  }
  g.fillStyle = '#1a1208'
  g.font = '22px Rye, Georgia, serif'
  g.textAlign = 'center'
  g.fillText('CRUDE CAB', 128, 28)
  // a little rust
  g.fillStyle = 'rgba(120,50,20,0.55)'
  g.fillRect(18, 52, 14, 9)
  g.fillRect(214, 50, 20, 10)
  return tex(c)
}

export function roofSignTexture() {
  const [c, g] = canvas(128, 48)
  g.fillStyle = '#fff6c8'
  g.fillRect(0, 0, 128, 48)
  g.fillStyle = '#1a1208'
  g.font = 'bold 30px Arial'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText('CAB', 64, 26)
  return tex(c)
}
