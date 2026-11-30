// Verre liquide (goutte d'eau) pour Aurelys.
// Basé sur « Liquid Glass » © 2026 Archis Vaze, licence MIT (conserver cette ligne).
// Chrome / Edge / Android : réfraction réelle (filtre SVG sur le fond).
// Safari / iPhone / Firefox : repli WebGL (déforme les photos et les couleurs de la page).
import { useEffect } from 'react'

// Variables du verre : valeurs de la goutte d'eau du site profil (verre 100 % transparent)
export const GLASS = {
  radius: 60,
  surface: 'convex_squircle', // convex_squircle | convex_circle | concave
  glassThickness: 80,
  bezelWidth: 60,
  refractiveIndex: 3.0,
  scaleRatio: 1.0,
  blur: 0,
  specularOpacity: 0.5,
  specularSaturation: 4,
  specularAngle: Math.PI / 3,
  // Repli iPhone / Safari
  iosBand: 60,
  iosRefraction: 44,
  iosSpecular: 0.5,
  iosTexScale: 1.5,
  iosMaxDpr: 2,
}

const NS = 'http://www.w3.org/2000/svg'

const SURFACES = {
  convex_squircle: (x) => Math.pow(1 - Math.pow(1 - x, 4), 0.25),
  convex_circle: (x) => Math.sqrt(1 - (1 - x) * (1 - x)),
  concave: (x) => 1 - Math.sqrt(1 - (1 - x) * (1 - x)),
}

// Loi de Snell-Descartes appliquée au profil du bord
function refractionProfile(thickness, bezel, heightFn, ior, samples = 128) {
  const eta = 1 / ior
  const refract = (nx, ny) => {
    const k = 1 - eta * eta * (1 - ny * ny)
    if (k < 0) return null
    const sq = Math.sqrt(k)
    return [-(eta * ny + sq) * nx, eta - (eta * ny + sq) * ny]
  }
  const profile = new Float64Array(samples)
  for (let i = 0; i < samples; i++) {
    const x = i / samples
    const y = heightFn(x)
    const dx = x < 1 ? 0.0001 : -0.0001
    const deriv = (heightFn(x + dx) - y) / dx
    const mag = Math.sqrt(deriv * deriv + 1)
    const ref = refract(-deriv / mag, -1 / mag)
    profile[i] = ref ? ref[0] * ((y * bezel + thickness) / ref[1]) : 0
  }
  return profile
}

// Parcourt uniquement les pixels du bord (le centre est plat)
function forEachBezelPixel(w, h, r, bezel, cb) {
  const rSq = r * r
  const r1Sq = (r + 1) ** 2
  const rBSq = Math.max(r - bezel, 0) ** 2
  const wB = w - r * 2
  const hB = h - r * 2
  const sqR = Math.sqrt(rSq)
  const sqR1 = Math.sqrt(r1Sq)
  const band = Math.ceil(r) + 1
  for (let y1 = 0; y1 < h; y1++) {
    const inBandY = y1 < band || y1 >= h - band
    for (let x1 = 0; x1 < w; x1++) {
      if (!inBandY && x1 >= band && x1 < w - band) {
        x1 = w - band - 1
        continue
      }
      const x = x1 < r ? x1 - r : x1 >= w - r ? x1 - r - wB : 0
      const y = y1 < r ? y1 - r : y1 >= h - r ? y1 - r - hB : 0
      const dSq = x * x + y * y
      if (dSq > r1Sq || dSq < rBSq) continue
      const dist = Math.sqrt(dSq)
      const op = dSq < rSq ? 1 : 1 - (dist - sqR) / (sqR1 - sqR)
      if (op <= 0 || dist === 0) continue
      cb((y1 * w + x1) * 4, x / dist, y / dist, r - dist, op)
    }
  }
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')
  return { c, ctx, img: ctx.createImageData(w, h) }
}

function displacementMap(w, h, r, bezel, profile, maxDisp) {
  const { c, ctx, img } = makeCanvas(w, h)
  const d = img.data
  for (let i = 0; i < d.length; i += 4) {
    d[i] = 128
    d[i + 1] = 128
    d[i + 2] = 0
    d[i + 3] = 255
  }
  const S = profile.length
  forEachBezelPixel(w, h, r, bezel, (idx, cos, sin, fromSide, op) => {
    const disp = profile[Math.min(((fromSide / bezel) * S) | 0, S - 1)] || 0
    d[idx] = (128 + ((-cos * disp) / maxDisp) * 127 * op + 0.5) | 0
    d[idx + 1] = (128 + ((-sin * disp) / maxDisp) * 127 * op + 0.5) | 0
  })
  ctx.putImageData(img, 0, 0)
  return c.toDataURL()
}

function specularMap(w, h, r, bezel, angle) {
  const { c, ctx, img } = makeCanvas(w, h)
  const d = img.data
  const sv = [Math.cos(angle), Math.sin(angle)]
  forEachBezelPixel(w, h, r, bezel, (idx, cos, sin, fromSide, op) => {
    const dot = Math.abs(cos * sv[0] - sin * sv[1])
    const edge = Math.sqrt(Math.max(0, 1 - (1 - fromSide) ** 2))
    const coeff = dot * edge
    const col = (255 * coeff) | 0
    d[idx] = d[idx + 1] = d[idx + 2] = col
    d[idx + 3] = (col * coeff * op) | 0
  })
  ctx.putImageData(img, 0, 0)
  return c.toDataURL()
}

// backdrop-filter: url(#svg) n'est rendu que par Chromium (pas Safari, pas Firefox)
export const SUPPORTS_REFRACTION = (() => {
  const brands = navigator.userAgentData && navigator.userAgentData.brands
  if (brands) return brands.some((b) => /Chromium/.test(b.brand))
  return /(Chrome|Chromium)\//.test(navigator.userAgent) && !/Firefox\//.test(navigator.userAgent)
})()

let svgDefs = null
let uid = 0
function ensureDefs() {
  if (svgDefs && svgDefs.isConnected) return svgDefs
  const svg = document.createElementNS(NS, 'svg')
  svg.setAttribute('width', '0')
  svg.setAttribute('height', '0')
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('color-interpolation-filters', 'sRGB')
  svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none'
  svgDefs = document.createElementNS(NS, 'defs')
  svg.appendChild(svgDefs)
  document.body.appendChild(svg)
  return svgDefs
}

/* ---------- Chrome / Edge / Android : réfraction réelle ---------- */
function applyChrome(el, o) {
  const defs = ensureDefs()
  const id = `lg-filter-${++uid}`
  let filter = null
  let last = ''
  let raf = 0

  const build = () => {
    const w = el.offsetWidth
    const h = el.offsetHeight
    if (w < 2 || h < 2) return
    const key = `${w}x${h}`
    if (key === last) return
    last = key
    const radius = Math.floor(Math.min(o.radius, w / 2, h / 2))
    const bezel = Math.max(1, Math.min(o.bezelWidth, radius - 1, Math.min(w, h) / 2 - 1))
    const profile = refractionProfile(
      o.glassThickness,
      bezel,
      SURFACES[o.surface] || SURFACES.convex_squircle,
      o.refractiveIndex,
    )
    let maxDisp = 0
    for (let i = 0; i < profile.length; i++) maxDisp = Math.max(maxDisp, Math.abs(profile[i]))
    maxDisp = maxDisp || 1
    const disp = displacementMap(w, h, radius, bezel, profile, maxDisp)
    const spec = specularMap(w, h, radius, bezel * 2.5, o.specularAngle)
    const tmp = document.createElementNS(NS, 'svg')
    tmp.innerHTML = `<filter id="${id}" x="0%" y="0%" width="100%" height="100%">
  <feGaussianBlur in="SourceGraphic" stdDeviation="${o.blur}" result="blurred_source"/>
  <feImage href="${disp}" x="0" y="0" width="${w}" height="${h}" result="disp_map"/>
  <feDisplacementMap in="blurred_source" in2="disp_map" scale="${maxDisp * o.scaleRatio}" xChannelSelector="R" yChannelSelector="G" result="displaced"/>
  <feColorMatrix in="displaced" type="saturate" values="${o.specularSaturation}" result="displaced_sat"/>
  <feImage href="${spec}" x="0" y="0" width="${w}" height="${h}" result="spec_layer"/>
  <feComposite in="displaced_sat" in2="spec_layer" operator="in" result="spec_masked"/>
  <feComponentTransfer in="spec_layer" result="spec_faded"><feFuncA type="linear" slope="${o.specularOpacity}"/></feComponentTransfer>
  <feBlend in="spec_masked" in2="displaced" mode="normal" result="with_sat"/>
  <feBlend in="spec_faded" in2="with_sat" mode="normal"/>
</filter>`
    const f = tmp.firstElementChild
    if (filter) filter.replaceWith(f)
    else defs.appendChild(f)
    filter = f
    el.style.setProperty('--lg-filter', `url(#${id})`)
  }

  const ro = new ResizeObserver(() => {
    cancelAnimationFrame(raf)
    raf = requestAnimationFrame(build)
  })
  ro.observe(el)
  build()

  return () => {
    ro.disconnect()
    cancelAnimationFrame(raf)
    if (filter) filter.remove()
    el.style.removeProperty('--lg-filter')
  }
}

/* ---------- Safari / iPhone / Firefox : repli WebGL ---------- */
const VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.0,1.0);}'
const FRAG = `
precision mediump float;
uniform sampler2D uTex;
uniform vec2 uBuf, uView, uOrigin, uHalf;
uniform float uDpr, uRad, uBand, uRefract, uSpec, uAngle;
float sdBox(vec2 p, vec2 b, float r){
  vec2 q = abs(p) - b + r;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}
vec3 bg(vec2 v){ return texture2D(uTex, clamp(v / uView, 0.001, 0.999)).rgb; }
void main(){
  vec2 l = vec2(gl_FragCoord.x, uBuf.y - gl_FragCoord.y) / uDpr;
  vec2 p = l - uHalf;
  float sd = sdBox(p, uHalf, uRad);
  vec2 e = vec2(1.0, 0.0);
  vec2 g = vec2(sdBox(p + e.xy, uHalf, uRad) - sdBox(p - e.xy, uHalf, uRad),
                sdBox(p + e.yx, uHalf, uRad) - sdBox(p - e.yx, uHalf, uRad));
  vec2 n = g / max(length(g), 0.0001);
  float band = max(min(uBand, min(uHalf.x, uHalf.y) - 1.0), 1.0);
  float depth = max(-sd, 0.0);
  float t = clamp(1.0 - depth / band, 0.0, 1.0);
  vec3 c = bg(uOrigin + l + n * (uRefract * t * t));
  float dd = abs(dot(n, vec2(cos(uAngle), -sin(uAngle))));
  float ring = exp(-depth * depth / 1.4);
  c += uSpec * dd * (ring + 0.10 * t * t * t);
  float a = 1.0 - smoothstep(-0.75, 0.75, sd);
  gl_FragColor = vec4(c * a, a);
}`

/* ---------- Décor du verre (iPhone / Safari) ----------
   Ces navigateurs ne savent pas déformer le vrai fond de la page : on le redessine donc dans un canvas,
   SANS rien trier : fonds, dégradés, photos, bordures, textes, boutons, icônes. Tout ce qui est derrière est réfracté. */
const imgCache = new Map()
function loadImg(src, onReady) {
  let e = imgCache.get(src)
  if (!e) {
    e = { img: new Image(), ok: false, cbs: new Set() }
    e.img.crossOrigin = 'anonymous' // photos du serveur : lisibles dans le canvas
    e.img.onload = () => {
      e.ok = true
      e.cbs.forEach((f) => f())
    }
    e.img.src = src
    imgCache.set(src, e)
  }
  e.cbs.add(onReady)
  return e.ok ? e.img : null
}

const splitTop = (s) => {
  const out = []
  let d = 0
  let cur = ''
  for (const ch of s) {
    if (ch === '(') d++
    if (ch === ')') d--
    if (ch === ',' && d === 0) {
      out.push(cur.trim())
      cur = ''
    } else cur += ch
  }
  if (cur.trim()) out.push(cur.trim())
  return out
}
const clear = (c) => !c || c === 'transparent' || c === 'rgba(0, 0, 0, 0)'
const radiusOf = (cs, r) => {
  const v = cs.borderTopLeftRadius || '0px'
  return v.endsWith('%') ? (parseFloat(v) / 100) * Math.min(r.width, r.height) : parseFloat(v) || 0
}
function shape(ctx, r, rad) {
  ctx.beginPath()
  const k = Math.max(0, Math.min(rad, r.width / 2, r.height / 2))
  if (ctx.roundRect && k > 0) ctx.roundRect(r.left, r.top, r.width, r.height, k)
  else ctx.rect(r.left, r.top, r.width, r.height)
}

function gradientFill(ctx, layer, r) {
  const m = /^(?:repeating-)?(linear|radial)-gradient\((.*)\)$/s.exec(layer)
  if (!m) return
  const parts = splitTop(m[2])
  const isColor = (p) => /^(rgb|hsl|#|color\(|oklab|oklch|lab|lch)/i.test(p)
  let cfg = ''
  if (!isColor(parts[0])) cfg = parts.shift()
  const stops = parts.map((p) => {
    const t = /^(.+\))\s+(-?[\d.]+)(%|px)$/.exec(p)
    return t ? { c: t[1], p: parseFloat(t[2]), u: t[3] } : { c: p, p: null }
  })
  if (stops.length < 2) return
  const cx = r.left + r.width / 2
  const cy = r.top + r.height / 2
  let g
  let len
  if (m[1] === 'linear') {
    let a = 180
    const dir = /^to\s+(.+)$/.exec(cfg)
    if (dir) {
      const d = dir[1]
      a = (d.includes('top') ? (d.includes('right') ? 45 : d.includes('left') ? 315 : 0) : d.includes('bottom') ? (d.includes('right') ? 135 : d.includes('left') ? 225 : 180) : d.includes('right') ? 90 : 270)
    } else if (cfg) {
      const n = parseFloat(cfg)
      a = cfg.endsWith('turn') ? n * 360 : cfg.endsWith('rad') ? (n * 180) / Math.PI : n
    }
    const rad = (a * Math.PI) / 180
    const dx = Math.sin(rad)
    const dy = -Math.cos(rad)
    len = Math.abs(r.width * dx) + Math.abs(r.height * dy)
    g = ctx.createLinearGradient(cx - (dx * len) / 2, cy - (dy * len) / 2, cx + (dx * len) / 2, cy + (dy * len) / 2)
  } else {
    const at = /at\s+(-?[\d.]+)%\s+(-?[\d.]+)%/.exec(cfg)
    const gx = at ? r.left + (r.width * parseFloat(at[1])) / 100 : cx
    const gy = at ? r.top + (r.height * parseFloat(at[2])) / 100 : cy
    len = /closest-side/.test(cfg) ? Math.min(r.width, r.height) : Math.hypot(r.width, r.height) / 2
    g = ctx.createRadialGradient(gx, gy, 0, gx, gy, len)
    len = len || 1
  }
  stops.forEach((s, i) => {
    if (s.p === null) s.o = i === 0 ? 0 : i === stops.length - 1 ? 1 : null
    else s.o = s.u === '%' ? s.p / 100 : s.p / (len || 1)
  })
  for (let i = 0; i < stops.length; i++) {
    if (stops[i].o !== null) continue
    let j = i
    while (stops[j].o === null) j++
    const a0 = stops[i - 1].o
    const step = (stops[j].o - a0) / (j - i + 1)
    for (let k = i; k < j; k++) stops[k].o = a0 + step * (k - i + 1)
  }
  let prev = 0
  for (const s of stops) {
    prev = Math.min(1, Math.max(prev, s.o))
    g.addColorStop(prev, s.c)
  }
  ctx.fillStyle = g
  ctx.fillRect(r.left, r.top, r.width, r.height)
}

function drawBgImage(ctx, im, r, size, pos) {
  const iw = im.naturalWidth
  const ih = im.naturalHeight
  if (!iw || !ih) return
  let w = iw
  let h = ih
  if (size === 'cover') {
    const k = Math.max(r.width / iw, r.height / ih)
    w = iw * k
    h = ih * k
  } else if (size === 'contain') {
    const k = Math.min(r.width / iw, r.height / ih)
    w = iw * k
    h = ih * k
  } else if (size && size !== 'auto') {
    const [sw, sh] = size.split(/\s+/)
    const val = (t, ref) => (t === undefined || t === 'auto' ? null : t.endsWith('%') ? (parseFloat(t) / 100) * ref : parseFloat(t))
    const vw = val(sw, r.width)
    const vh2 = val(sh, r.height)
    if (vw && vh2) {
      w = vw
      h = vh2
    } else if (vw) {
      w = vw
      h = (ih * vw) / iw
    } else if (vh2) {
      h = vh2
      w = (iw * vh2) / ih
    }
  }
  const [px, py] = (pos || '50% 50%').split(/\s+/)
  const at = (t, free) => (t === undefined ? free / 2 : t.endsWith('%') ? (free * parseFloat(t)) / 100 : parseFloat(t) || 0)
  ctx.drawImage(im, r.left + at(px, r.width - w), r.top + at(py, r.height - h), w, h)
}

function paintPage(ctx, vw, vh, skip, request, useImgs) {
  for (const e of document.body.querySelectorAll('*')) {
    if (skip.contains(e) || e.tagName === 'CANVAS' || (e instanceof SVGElement && e.ownerSVGElement)) continue
    const r = e.getBoundingClientRect()
    if (r.width < 1 || r.height < 1 || r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw) continue
    const cs = getComputedStyle(e)
    if (cs.display === 'none' || cs.visibility === 'hidden') continue
    const op = parseFloat(cs.opacity)
    if (op === 0) continue
    ctx.globalAlpha = Number.isFinite(op) ? op : 1

    try {
      if (e instanceof SVGSVGElement) {
        // icône SVG : sérialisée en image (currentColor remplacé par la couleur réelle)
        if (useImgs) {
          const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
            new XMLSerializer()
              .serializeToString(e)
              .replace(/currentColor/g, cs.color)
              .replace(/^<svg/, `<svg width="${r.width}" height="${r.height}"`),
          )}`
          const im = loadImg(src, request)
          if (im) ctx.drawImage(im, r.left, r.top, r.width, r.height)
        }
        continue
      }

      const rad = radiusOf(cs, r)
      if (!clear(cs.backgroundColor)) {
        ctx.fillStyle = cs.backgroundColor
        shape(ctx, r, rad)
        ctx.fill()
      }
      const bi = cs.backgroundImage
      if (bi && bi !== 'none') {
        const layers = splitTop(bi)
        const sizes = splitTop(cs.backgroundSize)
        const poss = splitTop(cs.backgroundPosition)
        ctx.save()
        shape(ctx, r, rad)
        ctx.clip()
        for (let i = layers.length - 1; i >= 0; i--) {
          const L = layers[i]
          if (L.startsWith('url(')) {
            if (!useImgs) continue
            const src = L.slice(4, -1).trim().replace(/^["']|["']$/g, '')
            const im = loadImg(src, request)
            if (im) drawBgImage(ctx, im, r, sizes[i % sizes.length], poss[i % poss.length])
          } else gradientFill(ctx, L, r)
        }
        ctx.restore()
      }
      const bw = parseFloat(cs.borderTopWidth) || 0
      if (bw > 0 && cs.borderTopStyle !== 'none' && !clear(cs.borderTopColor) && ['Right', 'Bottom', 'Left'].every((s) => parseFloat(cs[`border${s}Width`]) === bw)) {
        ctx.lineWidth = bw
        ctx.strokeStyle = cs.borderTopColor
        shape(ctx, { left: r.left + bw / 2, top: r.top + bw / 2, width: r.width - bw, height: r.height - bw }, rad - bw / 2)
        ctx.stroke()
      }

      if (e.tagName === 'IMG' && useImgs) {
        const im = loadImg(e.currentSrc || e.src, request)
        if (im) {
          ctx.save()
          shape(ctx, r, rad)
          ctx.clip()
          drawBgImage(ctx, im, r, cs.objectFit === 'cover' ? 'cover' : cs.objectFit === 'contain' ? 'contain' : `${r.width}px ${r.height}px`, cs.objectPosition)
          ctx.restore()
        }
      }

      // Textes (mot par mot, à leur vraie position)
      const fillC = cs.webkitTextFillColor || cs.color
      const sw = parseFloat(cs.webkitTextStrokeWidth) || 0
      for (const n of e.childNodes) {
        if (n.nodeType !== 3 || !/\S/.test(n.nodeValue)) continue
        ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
        if ('letterSpacing' in ctx) ctx.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing
        ctx.textBaseline = 'middle'
        ctx.lineJoin = 'round'
        ctx.lineWidth = sw
        ctx.strokeStyle = cs.webkitTextStrokeColor
        ctx.fillStyle = fillC
        const rng = document.createRange()
        const re = /\S+/g
        let m
        while ((m = re.exec(n.nodeValue))) {
          rng.setStart(n, m.index)
          rng.setEnd(n, m.index + m[0].length)
          const rr = rng.getBoundingClientRect()
          if (rr.width < 1 || rr.bottom < 0 || rr.top > vh) continue
          const word = cs.textTransform === 'uppercase' ? m[0].toUpperCase() : cs.textTransform === 'lowercase' ? m[0].toLowerCase() : m[0]
          if (sw > 0) ctx.strokeText(word, rr.left, rr.top + rr.height / 2, rr.width)
          if (!clear(fillC)) ctx.fillText(word, rr.left, rr.top + rr.height / 2, rr.width)
        }
      }
    } catch {
      /* élément illisible : ignoré, le reste du décor continue */
    }
  }
  ctx.globalAlpha = 1
}

function applyGL(el, o) {
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  canvas.style.cssText =
    'position:absolute;inset:0;width:100%;height:100%;border-radius:inherit;z-index:-1;pointer-events:none'
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false })
  if (!gl) return () => {}

  const sh = (type, src) => {
    const s = gl.createShader(type)
    gl.shaderSource(s, src)
    gl.compileShader(s)
    return s
  }
  const prog = gl.createProgram()
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT))
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG))
  gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return () => {}
  gl.useProgram(prog)
  const buf = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buf)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
  const loc = gl.getAttribLocation(prog, 'a')
  gl.enableVertexAttribArray(loc)
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
  const U = {}
  ;['uTex', 'uBuf', 'uView', 'uOrigin', 'uHalf', 'uDpr', 'uRad', 'uBand', 'uRefract', 'uSpec', 'uAngle'].forEach(
    (n) => (U[n] = gl.getUniformLocation(prog, n)),
  )
  const tex = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.uniform1i(U.uTex, 0)
  el.prepend(canvas)

  // Décor : la page (fond, grande photo d'accueil, images) redessinée dans un canvas 2D
  const scene = document.createElement('canvas')
  const sx = scene.getContext('2d')
  let useImgs = true

  const paintScene = (vw, vh, k) => {
    if (scene.width !== Math.round(vw * k) || scene.height !== Math.round(vh * k)) {
      scene.width = Math.round(vw * k)
      scene.height = Math.round(vh * k)
    }
    sx.setTransform(k, 0, 0, k, 0, 0)
    sx.fillStyle = getComputedStyle(document.body).backgroundColor || '#fff'
    sx.fillRect(0, 0, vw, vh)

    paintPage(sx, vw, vh, el, request, useImgs)
  }

  let dirty = true
  let raf = 0
  const frame = () => {
    raf = 0
    if (!dirty) return
    dirty = false
    const r = el.getBoundingClientRect()
    if (r.width < 2 || r.height < 2 || r.bottom < -50 || r.top > window.innerHeight + 50) return
    const vw = window.innerWidth
    const vh = window.innerHeight
    const dpr = Math.min(window.devicePixelRatio || 1, o.iosMaxDpr)
    paintScene(vw, vh, Math.min(dpr, o.iosTexScale))
    gl.bindTexture(gl.TEXTURE_2D, tex)
    try {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, scene)
    } catch {
      // images d'un autre site : on les retire du décor et on redessine
      useImgs = false
      dirty = true
      raf = requestAnimationFrame(frame)
      return
    }
    const cw = Math.round(r.width * dpr)
    const ch = Math.round(r.height * dpr)
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw
      canvas.height = ch
    }
    const hw = r.width / 2
    const hh = r.height / 2
    gl.viewport(0, 0, cw, ch)
    gl.uniform2f(U.uBuf, cw, ch)
    gl.uniform1f(U.uDpr, cw / r.width)
    gl.uniform2f(U.uView, vw, vh)
    gl.uniform2f(U.uOrigin, r.left, r.top)
    gl.uniform2f(U.uHalf, hw, hh)
    gl.uniform1f(U.uRad, Math.min(o.radius, hw, hh))
    gl.uniform1f(U.uBand, o.iosBand)
    gl.uniform1f(U.uRefract, o.iosRefraction)
    gl.uniform1f(U.uSpec, o.iosSpecular)
    gl.uniform1f(U.uAngle, o.specularAngle)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }
  const request = () => {
    dirty = true
    if (!raf) raf = requestAnimationFrame(frame)
  }

  window.addEventListener('scroll', request, { passive: true, capture: true })
  window.addEventListener('resize', request)
  document.addEventListener('load', request, true)
  const ro = new ResizeObserver(request)
  ro.observe(el)
  const mo = new MutationObserver(request) // changement de mode / de couleur
  mo.observe(document.documentElement, { attributes: true })
  request()

  return () => {
    cancelAnimationFrame(raf)
    window.removeEventListener('scroll', request, { capture: true })
    window.removeEventListener('resize', request)
    document.removeEventListener('load', request, true)
    ro.disconnect()
    mo.disconnect()
    canvas.remove()
  }
}

// Applique le verre liquide à un élément (ref React)
export function useLiquidGlass(ref) {
  useEffect(() => {
    const el = ref.current
    if (!el) return undefined
    return SUPPORTS_REFRACTION ? applyChrome(el, GLASS) : applyGL(el, GLASS)
  }, [ref])
}
