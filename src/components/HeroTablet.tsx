// 출처: pre-tablet-motion.html (PRE · Tablet motion). 계산·숫자는 원본 그대로 옮기고 타입만 붙였다.
// 페리가 태블릿을 들고 12초 주기로 눈을 세 번 깜빡이고, 태블릿 화면에는 채팅이 그려지며 답변 말풍선이 나타났다 사라진다.
// 머리의 접힌 모서리는 살랑인다. WebGL로 그물(메시)을 비틀어 그리고, 안 되면 2D 캔버스로 그린다.
import { useEffect, useRef } from 'react'
import periTablet from '../assets/brand/peri-tablet.webp'

type P = { x: number; y: number }
const W = 1448
const H = 1086

/** 원본 삼각형(s)을 대상 삼각형(d)으로 옮겨 그린다 (가장자리 틈이 보이지 않게 3px 넓혀 자른다) */
function triangle(ctx: CanvasRenderingContext2D, img: CanvasImageSource, s: P[], d: P[]) {
  const [a, b, c] = s
  const [A, B, C] = d
  const den = a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y)
  if (Math.abs(den) < 0.00001) return
  const coef = (k: 'x' | 'y') => [
    (A[k] * (b.y - c.y) + B[k] * (c.y - a.y) + C[k] * (a.y - b.y)) / den,
    (A[k] * (c.x - b.x) + B[k] * (a.x - c.x) + C[k] * (b.x - a.x)) / den,
    (A[k] * (b.x * c.y - c.x * b.y) + B[k] * (c.x * a.y - a.x * c.y) + C[k] * (a.x * b.y - b.x * a.y)) / den,
  ]
  const u = coef('x')
  const v = coef('y')
  ctx.save()
  ctx.beginPath()
  const mid = { x: (A.x + B.x + C.x) / 3, y: (A.y + B.y + C.y) / 3 }
  ;[A, B, C].forEach((p, i) => {
    const dx = p.x - mid.x
    const dy = p.y - mid.y
    const l = Math.hypot(dx, dy) || 1
    if (i) ctx.lineTo(p.x + (dx / l) * 3, p.y + (dy / l) * 3)
    else ctx.moveTo(p.x + (dx / l) * 3, p.y + (dy / l) * 3)
  })
  ctx.closePath()
  ctx.clip()
  ctx.transform(u[0], v[0], u[1], v[1], u[2], v[2])
  ctx.drawImage(img, 0, 0)
  ctx.restore()
}

const clamp = (x: number) => Math.max(0, Math.min(1, x))
const ease = (x: number) => {
  x = clamp(x)
  return x * x * (3 - 2 * x)
}

/** t초일 때 상태: 깜빡임(12초 중 1.4 · 6.2 · 10.8초), 답변 말풍선이 나타나는 정도 */
function state(t: number) {
  const phase = t % 12
  let blink = 0
  for (const b of [1.4, 6.2, 10.8]) {
    const d = phase - b
    let k = 0
    if (d >= 0 && d < 0.085) k = ease(d / 0.085)
    else if (d >= 0.085 && d < 0.12) k = 1
    else if (d >= 0.12 && d < 0.28) k = 1 - ease((d - 0.12) / 0.16)
    blink = Math.max(blink, k)
  }
  return { blink, glance: 0, breath: 0, reply: ease((phase - 3.5) / 0.55) * (1 - ease((phase - 10.8) / 0.6)), phase }
}

function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, color: string) {
  c.fillStyle = color
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fill()
}

/** 태블릿 화면(240×400): 로고 · 질문 말풍선 · 내 답변 · (입력 중 점 3개 → 답변) · 입력창 */
function ui(c: CanvasRenderingContext2D, t: number) {
  const m = state(t)
  c.clearRect(0, 0, 240, 400)
  rr(c, 0, 0, 240, 400, 12, '#fff')
  rr(c, 18, 21, 14, 24, 7, '#3385fb')
  rr(c, 29, 15, 14, 24, 7, '#6ca5ff')
  rr(c, 60, 26, 86, 7, 4, '#b7c0ca')
  for (let j = 0; j < 2; j++) {
    const y = 89 + j * 153
    c.fillStyle = '#78a7fa'
    c.beginPath()
    c.arc(24, y + 8, 10, 0, Math.PI * 2)
    c.fill()
  }
  rr(c, 46, 79, 166, 57, 20, '#edf0f4')
  rr(c, 61, 94, 119, 7, 4, '#aeb8c3')
  rr(c, 61, 110, 83, 7, 4, '#b7c1cc')
  rr(c, 66, 159, 155, 60, 20, '#d6e5ff')
  rr(c, 81, 176, 112, 7, 4, '#6499ee')
  rr(c, 81, 193, 80, 7, 4, '#6499ee')
  const alpha = m.reply
  rr(c, 46, 238, 104 + alpha * 62, 43 + alpha * 16, 18, '#edf0f4')
  c.globalAlpha = 1 - alpha
  for (let i = 0; i < 3; i++) {
    const k = (Math.sin(t * 5 - i * 0.85) + 1) / 2
    c.fillStyle = `rgba(89,129,182,${0.35 + k * 0.6})`
    c.beginPath()
    c.arc(70 + i * 21, 258 - k * 3, 4.4, 0, Math.PI * 2)
    c.fill()
  }
  c.globalAlpha = alpha
  rr(c, 61, 254, 111, 6, 3, '#9eacbe')
  rr(c, 61, 270, 75, 6, 3, '#b9c4d1')
  c.globalAlpha = 1
  rr(c, 15, 350, 163, 33, 16, '#f5f7fa')
  c.strokeStyle = '#dce2eb'
  c.lineWidth = 1.5
  c.stroke()
  c.fillStyle = '#4288f8'
  c.beginPath()
  c.arc(205, 367, 16, 0, Math.PI * 2)
  c.fill()
  c.strokeStyle = 'white'
  c.lineWidth = 2.8
  c.lineCap = 'round'
  c.beginPath()
  c.moveTo(205, 374)
  c.lineTo(205, 359)
  c.moveTo(199, 365)
  c.lineTo(205, 359)
  c.lineTo(211, 365)
  c.stroke()
}

/** 한 장면의 그림(텍스처): 원본 + 감은 눈 + 태블릿 화면 */
function texture(ctx: CanvasRenderingContext2D, img: HTMLImageElement, panel: HTMLCanvasElement, t: number) {
  ctx.clearRect(0, 0, W, H)
  ctx.drawImage(img, 0, 0)
  const shut = state(t).blink
  if (shut > 0) {
    for (const [ex, ey, ew, eh] of [
      [534, 466, 64, 104],
      [773, 431, 67, 108],
    ]) {
      const col = ctx.getImageData(ex - 75, ey, 1, 1).data
      ctx.save()
      for (let r = 1; r >= 0; r -= 0.025) {
        ctx.globalAlpha = r > 0.82 ? 0.16 : 1
        ctx.fillStyle = `rgb(${col[0]},${col[1]},${col[2]})`
        ctx.beginPath()
        ctx.ellipse(ex, ey, ew * 0.86 * r, eh * 0.78 * r, 0, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
      const h = Math.max(5, eh * (1 - shut))
      ctx.save()
      ctx.translate(ex, ey)
      ctx.rotate(-0.12)
      ctx.beginPath()
      ctx.ellipse(0, 0, ew / 2, h / 2, 0, 0, Math.PI * 2)
      ctx.clip()
      ctx.drawImage(img, ex - ew / 2, ey - eh / 2, ew, eh, -ew / 2, -h / 2, ew, h)
      ctx.restore()
    }
  }
  ui(panel.getContext('2d')!, t)
  const a = { x: 963, y: 546 }
  const b = { x: 1202, y: 551 }
  const c = { x: 1115, y: 929 }
  const d = { x: 881, y: 910 }
  triangle(ctx, panel, [{ x: 0, y: 0 }, { x: 240, y: 0 }, { x: 240, y: 400 }], [a, b, c])
  triangle(ctx, panel, [{ x: 0, y: 0 }, { x: 240, y: 400 }, { x: 0, y: 400 }], [a, c, d])
}

/** 그물 꼭짓점: 접힌 모서리 근처만 살랑이게 옮긴다 */
function points(t: number) {
  const m = state(t)
  const xs = [0, 150, 250, 350, 450, 485, 500, 515, 530, 545, 560, 580, 620, 680, 730, 745, 760, 775, 790, 805, 825, 850, 900, 940, 1000, 1100, 1250, 1448]
  const ys = [0, 100, 200, 300, 360, 380, 400, 415, 430, 445, 460, 475, 490, 505, 520, 540, 570, 620, 700, 780, 850, 950, 1086]
  const pts = ys.map((y) =>
    xs.map((x) => {
      const weight = (1 - ease((y - 640) / 150)) * (1 - ease((x - 850) / 100))
      let X = x + weight * m.glance * 7
      let Y = y - weight * m.breath
      const fold = Math.exp(-Math.pow((x - 400) / 160, 4) - Math.pow((y - 265) / 160, 4))
      const anchor = clamp((540 - x) / 210)
      const flutter = Math.sin(t * 1.65) * 1.7 + Math.sin(t * 2.8) * 0.45
      X += fold * anchor * flutter * 0.45
      Y -= fold * anchor * flutter
      return { x: X, y: Y }
    }),
  )
  return { pts, xs, ys }
}

/** WebGL이 없을 때: 2D 캔버스로 그물 삼각형을 하나씩 그린다 */
function draw(c: CanvasRenderingContext2D, tex: HTMLCanvasElement, t: number) {
  const { pts, xs, ys } = points(t)
  for (let j = 0; j < ys.length - 1; j++)
    for (let i = 0; i < xs.length - 1; i++) {
      const a = { x: xs[i], y: ys[j] }
      const b = { x: xs[i + 1], y: ys[j] }
      const d = { x: xs[i], y: ys[j + 1] }
      const e = { x: xs[i + 1], y: ys[j + 1] }
      triangle(c, tex, [a, b, e], [pts[j][i], pts[j][i + 1], pts[j + 1][i + 1]])
      triangle(c, tex, [a, e, d], [pts[j][i], pts[j + 1][i + 1], pts[j + 1][i]])
    }
}

/** WebGL 그리기 함수를 만든다. WebGL을 못 쓰면 null */
function gpu(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: false, antialias: true })
  if (!gl) return null
  const shader = (type: number, src: string) => {
    const x = gl.createShader(type)!
    gl.shaderSource(x, src)
    gl.compileShader(x)
    if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x) ?? 'shader')
    return x
  }
  const p = gl.createProgram()!
  gl.attachShader(p, shader(gl.VERTEX_SHADER, 'attribute vec2 pos;attribute vec2 uv;varying vec2 tex;void main(){gl_Position=vec4(pos.x/724.-1.,1.-pos.y/543.,0.,1.);tex=uv;}'))
  gl.attachShader(p, shader(gl.FRAGMENT_SHADER, 'precision mediump float;varying vec2 tex;uniform sampler2D image;void main(){gl_FragColor=texture2D(image,tex);}'))
  gl.linkProgram(p)
  gl.useProgram(p)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  for (const [name, off] of [
    ['pos', 0],
    ['uv', 8],
  ] as const) {
    const a = gl.getAttribLocation(p, name)
    gl.enableVertexAttribArray(a)
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 16, off)
  }
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  return (tex: HTMLCanvasElement, t: number) => {
    const { pts, xs, ys } = points(t)
    const v: number[] = []
    for (let j = 0; j < ys.length - 1; j++)
      for (let i = 0; i < xs.length - 1; i++)
        for (const [y, x] of [
          [j, i],
          [j, i + 1],
          [j + 1, i + 1],
          [j, i],
          [j + 1, i + 1],
          [j + 1, i],
        ])
          v.push(pts[y][x].x, pts[y][x].y, xs[x] / W, ys[y] / H)
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tex)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.DYNAMIC_DRAW)
    gl.drawArrays(gl.TRIANGLES, 0, v.length / 4)
  }
}

/** 메인 히어로의 태블릿 페리. 화면에 보이고 탭이 열려 있을 때만 시간이 흐른다. 동작 줄이기면 7초 장면(답변이 보이는 상태)에서 멈춘다 */
export function HeroTablet({ className = '' }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const tex = document.createElement('canvas')
    const panel = document.createElement('canvas')
    tex.width = W
    tex.height = H
    panel.width = 240
    panel.height = 400
    const tc = tex.getContext('2d', { willReadFrequently: true })!
    const render = gpu(canvas)
    const fallback = render ? null : canvas.getContext('2d')
    const img = new Image()
    const reduce = matchMedia('(prefers-reduced-motion: reduce)')
    // 프레임 루프 상태: 린트(렌더 후 변수 재할당 경고) 때문에 변수 대신 객체 속성에 둔다
    const loop = { time: 0, last: 0, visible: true, raf: 0, alive: true }
    const io = new IntersectionObserver((e) => (loop.visible = e[0].isIntersecting))
    io.observe(canvas)

    function frame(now: number) {
      if (!loop.alive) return
      if (loop.last && !document.hidden && loop.visible) loop.time += Math.min(0.05, (now - loop.last) / 1000)
      loop.last = now
      if (loop.visible) {
        const t = reduce.matches ? 7 : loop.time
        texture(tc, img, panel, t)
        if (render) render(tex, reduce.matches ? 0 : t)
        else if (fallback) {
          fallback.clearRect(0, 0, W, H)
          draw(fallback, tex, reduce.matches ? 0 : t)
        }
      }
      loop.raf = requestAnimationFrame(frame)
    }
    img.src = periTablet
    img
      .decode()
      .then(() => {
        if (loop.alive) loop.raf = requestAnimationFrame(frame)
      })
      .catch(() => {})
    return () => {
      loop.alive = false
      cancelAnimationFrame(loop.raf)
      io.disconnect()
    }
  }, [])

  return (
    <canvas
      ref={ref}
      width={W}
      height={H}
      role="img"
      aria-label="페리가 눈을 깜빡이며, 들고 있는 태블릿에서 채팅 답변이 나타납니다"
      className={`block h-auto w-full ${className}`}
    />
  )
}
