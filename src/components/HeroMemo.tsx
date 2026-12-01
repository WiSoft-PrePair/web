// 출처: prepair-memo-hero-v5 메모 캐릭터 (1.25초). 눈 깜빡임 + 접힌 모서리가 살짝 들리는 움직임. 계산·숫자는 원본 그대로, 타입만 붙였다.
import { useEffect, useRef, useState } from 'react'
import periMemo from '../assets/brand/peri-memo.webp'

const duration = 1.25
const eyes = [
  { x: 336, y: 254 },
  { x: 422, y: 236 },
]
const fold = { x: 395, y: 73, width: 190, height: 157 }

function ease(t: number) {
  const n = Math.max(0, Math.min(1, t))
  return n * n * (3 - 2 * n)
}

function blinkAmount(time: number) {
  return ease((time - 0.17) / 0.088) * (1 - ease((time - 0.262) / 0.15))
}

function foldLift(time: number) {
  return 18 * ease((time - 0.41) / 0.24) * (1 - ease((time - 0.68) / 0.39))
}

function remapRegion(ctx: CanvasRenderingContext2D, original: ImageData, width: number, x: number, y: number, w: number, h: number, sourceY: (x: number, y: number) => number) {
  const region = ctx.createImageData(w, h)
  const dest = region.data
  const src = original.data
  for (let row = 0; row < h; row++) {
    for (let col = 0; col < w; col++) {
      const actualX = x + col
      const actualY = y + row
      const sampleY = sourceY(actualX, actualY)
      const lowY = Math.max(0, Math.floor(sampleY))
      const mix = sampleY - lowY
      const offset = (row * w + col) * 4
      const sourceOffset = (lowY * width + actualX) * 4
      for (let channel = 0; channel < 4; channel++) {
        dest[offset + channel] = src[sourceOffset + channel] * (1 - mix) + src[sourceOffset + width * 4 + channel] * mix
      }
    }
  }
  ctx.putImageData(region, x, y)
}

function renderDetail(ctx: CanvasRenderingContext2D, base: ImageData, time: number) {
  ctx.putImageData(base, 0, 0)
  const blink = blinkAmount(time)
  if (blink > 0) {
    for (const eye of eyes) {
      remapRegion(ctx, base, base.width, eye.x - 26, eye.y - 36, 52, 72, (x, y) => {
        const weight = 1 - ease((Math.abs(x - eye.x) - 15) / 11)
        const compressed = 25 * (1 - 0.88 * blink * weight)
        const distance = Math.abs(y - eye.y)
        const sourceDistance = distance < compressed ? (25 * distance) / compressed : 25 + (11 * (distance - compressed)) / (36 - compressed)
        return eye.y + Math.sign(y - eye.y) * sourceDistance
      })
    }
  }
  const lift = foldLift(time)
  if (lift > 0) {
    remapRegion(ctx, base, base.width, fold.x, fold.y, fold.width, fold.height, (x, y) => {
      const diagonal = 50 + 0.67 * (x - 400)
      const along = ease((x - 405) / 52) * (1 - ease((x - 544) / 40))
      const across = ease((y - Math.max(82, diagonal)) / 34) * (1 - ease((y - 187) / 42))
      return y + lift * along * across
    })
  }
}

/** 히어로 왼쪽 메모 캐릭터: 처음 한 번 움직이고, 그 뒤 6~8초마다 다시 움직인다. 누르면 바로 다시 움직인다. 동작 줄이기면 정지 이미지만 보여 준다 */
export function HeroMemo() {
  const buttonRef = useRef<HTMLButtonElement>(null)
  const photoRef = useRef<HTMLImageElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  // 재생 중이면 캔버스를 보이고 원본 그림은 숨긴다 (원본의 :has 규칙과 같은 효과). 시작/끝에서만 바뀐다
  const [playing, setPlaying] = useState(false)
  const [disabled, setDisabled] = useState(true)

  useEffect(() => {
    const button = buttonRef.current
    const photo = photoRef.current
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d', { willReadFrequently: true })
    if (!button || !photo || !canvas || !ctx) return
    const preferences = matchMedia('(prefers-reduced-motion: reduce)')
    // 프레임 루프 상태: 린트(렌더 후 변수 재할당 경고) 때문에 변수 대신 객체 속성에 둔다
    // visible: 화면에 보이는지(IntersectionObserver), timer: 다음 자동 재생 예약
    const loop = { base: null as ImageData | null, frame: 0, alive: true, visible: true, timer: 0 }

    function stop() {
      cancelAnimationFrame(loop.frame)
      setPlaying(false)
    }
    function play() {
      if (!loop.base || preferences.matches) return
      stop()
      const clock = { start: undefined as number | undefined }
      function tick(now: number) {
        clock.start ??= now
        const elapsed = (now - clock.start) / 1000
        if (elapsed >= duration) return stop()
        renderDetail(ctx!, loop.base!, elapsed)
        setPlaying(true)
        loop.frame = requestAnimationFrame(tick)
      }
      loop.frame = requestAnimationFrame(tick)
    }
    // 주기 재생: 6~8초 사이 무작위 간격으로 다시 움직인다(일정하면 기계처럼 보여서). 안 보이거나 다른 탭이면 건너뛴다
    function schedule() {
      window.clearTimeout(loop.timer)
      if (!loop.base || preferences.matches) return
      loop.timer = window.setTimeout(() => {
        if (loop.visible && !document.hidden) play()
        schedule()
      }, 6000 + Math.random() * 2000)
    }
    function replay() {
      play()
      schedule()
    }
    function syncMotion() {
      const off = preferences.matches || !loop.base
      setDisabled(off)
      if (off) stop()
      schedule()
    }

    const io = new IntersectionObserver(([entry]) => (loop.visible = entry.isIntersecting))
    io.observe(button)
    button.addEventListener('click', replay)
    preferences.addEventListener('change', syncMotion)
    photo
      .decode()
      .then(() => {
        if (!loop.alive) return
        ctx.drawImage(photo, 0, 0)
        loop.base = ctx.getImageData(0, 0, canvas.width, canvas.height)
        syncMotion()
        replay()
      })
      .catch(stop)

    return () => {
      loop.alive = false
      cancelAnimationFrame(loop.frame)
      window.clearTimeout(loop.timer)
      io.disconnect()
      button.removeEventListener('click', replay)
      preferences.removeEventListener('change', syncMotion)
    }
  }, [])

  return (
    <figure className="relative isolate grid aspect-[4/3] w-full place-items-center">
      <button
        ref={buttonRef}
        type="button"
        aria-label="캐릭터 동작 다시 재생"
        disabled={disabled}
        className="relative block w-[min(63%,310px)] cursor-pointer rounded-2xl border-0 bg-transparent p-0 outline-none focus-visible:ring-2 focus-visible:ring-toss/40 focus-visible:ring-offset-4 disabled:cursor-default"
      >
        <img ref={photoRef} src={periMemo} width={800} height={640} alt="면접 질문지를 들고 앉은 PrePair 마스코트" className={`block h-auto w-full ${playing ? 'invisible' : ''}`} />
        <canvas ref={canvasRef} width={800} height={640} aria-hidden className={`pointer-events-none absolute inset-0 h-full w-full ${playing ? 'block' : 'hidden'}`} />
      </button>
    </figure>
  )
}
