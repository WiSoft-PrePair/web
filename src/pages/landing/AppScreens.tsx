import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import video from '../../assets/landing/video.webp'

/**
 * 랜딩 'HOW IT WORKS' 카드: 실제 앱 화면을 밝은 브라우저 창 틀에 담아 보여 준다.
 * 텍스트 면접은 자동 시연(public/landing-demo/text.html), 화상 면접은 캡처(src/assets/landing/video.webp, 1440×900, 2배).
 */

const frame = 'relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-line md:aspect-[16/10]'
const EASE = [0.22, 1, 0.36, 1] as const

/** 카드 안 은은한 색 번짐 배경 (밝은 바탕) */
const glow = (a: string, b: string) => ({
  background: `radial-gradient(60% 70% at 15% 100%, ${a}, transparent 70%), radial-gradient(55% 60% at 90% 0%, ${b}, transparent 70%), #f4f7fb`,
})

/** 브라우저 상단 바 */
function WindowBar() {
  return (
    <div aria-hidden className="flex h-[22px] shrink-0 items-center gap-1.5 border-b border-black/[0.05] bg-[#f2f4f6] px-2.5">
      <span className="h-[7px] w-[7px] rounded-full bg-[#ff5f57]" />
      <span className="h-[7px] w-[7px] rounded-full bg-[#febc2e]" />
      <span className="h-[7px] w-[7px] rounded-full bg-[#28c840]" />
    </div>
  )
}

function Window({ src, alt, className, delay = 0 }: { src: string; alt: string; className: string; delay?: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-10%' }}
      transition={{ duration: 1, delay, ease: EASE }}
      className={`absolute overflow-hidden rounded-[10px] border border-black/[0.06] bg-white shadow-[0_24px_60px_-24px_rgba(16,24,40,0.35)] ${className}`}
    >
      <WindowBar />
      <img src={src} alt={alt} loading="lazy" decoding="async" className="block w-full" />
    </motion.div>
  )
}

/**
 * 01 · 텍스트 면접: 질문 받기 → 답변 → 피드백을 자동으로 시연한다. 화면에 보일 때만 시작하고, 끝나면 흐려졌다가 처음부터 다시 보여 준다.
 * 시연 화면은 landing-demo에서 만든다. 움직임 줄이기면 재생하지 않고 첫 화면만 보여 준다.
 */
export function TextScreen() {
  const view = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  const reduce = useReducedMotion()
  const [size, setSize] = useState({ width: 960, height: 620, scale: 0 })
  const [shown, setShown] = useState(true)

  useEffect(() => {
    const el = view.current
    if (!el) return
    // 01. 창 크기에 맞춰 축소 | 시연 화면은 항상 넓은 화면 배치를 유지한다
    const observer = new ResizeObserver(() => {
      const width = el.clientWidth < 460 ? 720 : 960
      const scale = el.clientWidth / width
      if (scale > 0) setSize({ width, height: Math.ceil(el.clientHeight / scale), scale })
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const el = view.current
    const iframe = frame.current
    if (!el || !iframe || reduce) return
    let inView = false
    let playing = false
    let timer = 0
    // 02. 재생 시작 | 불러오기 전에 보낸 신호는 사라지므로 불러온 뒤에도 한 번 더 시도한다
    const play = () => {
      if (inView && !playing) iframe.contentWindow?.postMessage('play', '*')
    }
    const onMessage = (e: MessageEvent) => {
      if (e.source !== iframe.contentWindow) return
      if (e.data === 'ready') {
        playing = true
        setShown(true)
      } else if (e.data === 'finished') {
        setShown(false)
        timer = window.setTimeout(() => {
          playing = false
          play()
        }, 620)
      }
    }
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting
      play()
    }, { threshold: 0.3 })
    window.addEventListener('message', onMessage)
    iframe.addEventListener('load', play)
    observer.observe(el)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('message', onMessage)
      iframe.removeEventListener('load', play)
      observer.disconnect()
    }
  }, [reduce])

  return (
    <div className="flex aspect-[4/3] w-full flex-col overflow-hidden rounded-[10px] border border-black/[0.06] bg-white shadow-[0_16px_38px_-18px_rgba(16,40,64,0.25)] md:aspect-[1.38]">
      <WindowBar />
      <div ref={view} className="relative min-h-0 flex-1 overflow-clip">
        <iframe
          ref={frame}
          src="/landing-demo/text.html"
          title="텍스트 면접 예시: 질문을 받고 답변을 보내 피드백을 확인하는 과정"
          sandbox="allow-scripts allow-forms"
          loading="lazy"
          tabIndex={-1}
          className={`pointer-events-none absolute top-0 left-0 origin-top-left border-0 bg-white transition-opacity duration-500 ${shown ? 'opacity-100' : 'opacity-0'}`}
          style={{ width: size.width, height: size.height, transform: `scale(${size.scale})` }}
        />
      </div>
    </div>
  )
}

/** 02 · 화상 면접: 이력서 기반 질문 카드 + AI 면접관 + 내 카메라 (요소가 화면 네 귀퉁이에 퍼져 있어 창 전체를 보여 준다) */
export function VideoScreen() {
  return (
    <div className={frame} style={glow('rgba(139,123,255,0.16)', 'rgba(49,130,246,0.14)')}>
      <Window src={video} alt="화상 면접 화면: 이력서 기반 질문, AI 면접관, 내 카메라, 마이크·카메라 조작" className="top-[9%] left-1/2 w-[88%] -translate-x-1/2" />
    </div>
  )
}
