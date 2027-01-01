import { useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'

/**
 * 랜딩 'HOW IT WORKS' 카드: 실제 앱 화면을 밝은 브라우저 창 틀에 담아 보여 준다.
 * 둘 다 자동 시연이다 (public/landing-demo/text.html, video.html).
 */

/**
 * iframe에 준 zoom이 안쪽 화면까지 적용되는 브라우저인지 확인한다.
 * zoom은 줄어든 크기로 글자를 새로 그려 transform보다 또렷하지만, 적용되지 않는 브라우저에서는 화면이 잘린다.
 */
function canZoomFrame() {
  const probe = document.createElement('iframe')
  probe.style.cssText = 'position:fixed;visibility:hidden;border:0;width:200px;height:10px;zoom:0.5'
  document.body.append(probe)
  const width = probe.contentWindow?.innerWidth
  probe.remove()
  return width === 200
}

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

/**
 * 앱 화면을 자동으로 시연한다. 화면에 보일 때만 시작하고, 끝나면 흐려졌다가 처음부터 다시 보여 준다.
 * 시연 화면은 landing-demo에서 만든다. 움직임 줄이기면 재생하지 않고 결과 화면만 보여 준다.
 * widths는 장면별 시연 화면 폭이다. 시연이 'view:장면'을 보내면 그 폭으로 바꾼다.
 */
function DemoScreen({ src, title, widths }: { src: string; title: string; widths: { start: number; [scene: string]: number } }) {
  const view = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  const reduce = useReducedMotion()
  const [size, setSize] = useState({ width: 960, height: 620, scale: 0 })
  const [shown, setShown] = useState(true)
  const [scene, setScene] = useState('start')
  const [zoomable] = useState(canZoomFrame)

  useEffect(() => {
    const el = view.current
    if (!el) return
    // 01. 창 크기에 맞춰 축소 | 시연 화면은 항상 넓은 화면 배치를 유지한다
    const observer = new ResizeObserver(() => {
      const width = el.clientWidth < 460 ? 720 : widths[scene]
      const scale = el.clientWidth / width
      if (scale > 0) setSize({ width, height: Math.ceil(el.clientHeight / scale), scale })
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [scene, widths])

  useEffect(() => {
    const onScene = (e: MessageEvent) => {
      if (e.source === frame.current?.contentWindow && typeof e.data === 'string' && e.data.startsWith('view:')) setScene(e.data.slice(5))
    }
    window.addEventListener('message', onScene)
    return () => window.removeEventListener('message', onScene)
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
          src={src}
          title={title}
          sandbox="allow-scripts allow-forms"
          loading="lazy"
          tabIndex={-1}
          className={`pointer-events-none absolute top-0 left-0 origin-top-left border-0 bg-white transition-opacity duration-500 ${shown ? 'opacity-100' : 'opacity-0'}`}
          style={{ width: size.width, height: size.height, ...(zoomable ? { zoom: size.scale || 1 } : { transform: `scale(${size.scale})` }) }}
        />
      </div>
    </div>
  )
}

const TEXT_WIDTHS = { start: 960 }
// 리포트는 한눈에 들어오도록 더 넓은 화면을 축소해 보여 준다. 면접 화면도 폭이 같아야 리포트와 겹치며 바뀔 때 크기가 튀지 않는다
const VIDEO_WIDTHS = { start: 960, room: 1180, report: 1180 }

/** 01 · 텍스트 면접: 질문 받기 → 답변 → 피드백 */
export function TextScreen() {
  return <DemoScreen src="/landing-demo/text.html" title="텍스트 면접 예시: 질문을 받고 답변을 보내 피드백을 확인하는 과정" widths={TEXT_WIDTHS} />
}

/** 02 · 화상 면접: 질문 고르기 → 답변 → 리포트 */
export function VideoScreen() {
  return <DemoScreen src="/landing-demo/video.html" title="화상 면접 예시: 질문에 말로 답하고 답변과 전달력 리포트를 확인하는 과정" widths={VIDEO_WIDTHS} />
}
