import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

const PAD = 8 // 대상 주변 여유 (단계마다 pad로 바꿀 수 있다)
const GAP = 14 // 대상과 말풍선 사이
const MARGIN = 12 // 화면 가장자리 여유
const WIDTH = 300
/** 강조 칸 · 말풍선이 새 자리로 옮겨 갈 때: 출렁이지 않는 부드러운 스프링 */
const MOVE = { type: 'spring', stiffness: 260, damping: 32, mass: 0.9 } as const

type Side = 'right' | 'top' | 'left' | 'bottom'
/** side: 말풍선이 대상의 어느 쪽에 있는지, tip: 꼬리 위치(말풍선 기준, 가로 또는 세로 px) */
type Pos = { key: string; hl: { left: number; top: number; width: number; height: number }; radius: number; left: number; top: number; side: Side; tip: number }

/** 대상 칸 옆 빈 곳에 말풍선을 둔다: 오른쪽 → 위 → 왼쪽 → 아래 순으로 들어가는 곳, 화면 밖으로는 안 나가게 */
/** a: 말풍선이 가리킬 요소(기본은 대상). 대상 바깥에 두되, 높이·꼬리는 a에 맞춘다 (예: 창 전체를 비추고 그 안 버튼 옆에 말풍선) */
function place(r: DOMRect, w: number, h: number, pad: number, round: number, a: DOMRect = r): Pos {
  const hl = { left: r.left - pad, top: r.top - pad, width: r.width + pad * 2, height: r.height + pad * 2 }
  const vw = window.innerWidth
  const vh = window.innerHeight
  const x = (v: number) => Math.min(Math.max(v, MARGIN), vw - w - MARGIN)
  const y = (v: number) => Math.min(Math.max(v, MARGIN), vh - h - MARGIN)
  const midX = a.left + a.width / 2 - w / 2
  const midY = a.top + a.height / 2 - h / 2
  let left: number
  let top: number
  let side: Side
  if (hl.left + hl.width + GAP + w + MARGIN <= vw) [left, top, side] = [hl.left + hl.width + GAP, y(midY), 'right']
  else if (hl.top - GAP - h >= MARGIN) [left, top, side] = [x(midX), hl.top - GAP - h, 'top']
  else if (hl.left - GAP - w >= MARGIN) [left, top, side] = [hl.left - GAP - w, y(midY), 'left']
  else [left, top, side] = [x(midX), y(hl.top + hl.height + GAP), 'bottom']
  // 꼬리는 대상 가운데를 가리키되, 말풍선 모서리(둥근 부분)는 피한다
  const across = side === 'top' || side === 'bottom'
  const tip = Math.round(Math.min(Math.max(across ? a.left + a.width / 2 - left : a.top + a.height / 2 - top, 20), (across ? w : h) - 20))
  const p = { hl: { left: Math.round(hl.left), top: Math.round(hl.top), width: Math.round(hl.width), height: Math.round(hl.height) }, left: Math.round(left), top: Math.round(top), side, tip }
  // 모서리: 대상이 둥글면 그 곡선에 여유만큼 더해 나란히(겹쳐 보이지 않게), 각진 대상이면 작은 버튼처럼
  const radius = round > 0 ? round + pad : Math.min(14, Math.round(hl.height * 0.3))
  return { ...p, radius, key: `${p.hl.left},${p.hl.top},${p.hl.width},${p.hl.height},${radius},${p.left},${p.top},${side},${tip}` }
}

/**
 * 체험 가이드 한 칸: 대상(셀렉터)을 밝게 두고 바깥을 어둡게, 옆에 말풍선.
 * 대상이 아직 없으면 그리지 않고, 나타나면 보인다. 위치는 매 프레임 확인한다 (메뉴가 펼쳐지는 동안·스크롤·창 크기 변화에 따라가게).
 * 강조 칸 안은 그대로 누를 수 있고, 바깥 클릭은 막는다
 */
export function CoachMark({ target, anchor, title, text, step, total, onSkip, action, pad = PAD }: { target: string; anchor?: string; title: string; text: string; step: number; total: number; onSkip: () => void; action?: { label: string; onClick: () => void }; pad?: number }) {
  const [pos, setPos] = useState<Pos | null>(null)
  // 다음 단계의 대상이 아직 안 나타났으면(메뉴가 펼쳐지는 중 · 페이지 이동 중) 강조 칸은 직전 자리에 두고 말풍선만 숨긴다 → 깜빡이지 않고 이어진다
  const [found, setFound] = useState(false)
  // 단계가 바뀐 직후에만 스프링으로 옮겨 가고, 같은 대상을 따라갈 때(메뉴·창이 열리며 움직이는 중)는 바로 붙어 다닌다 → 늦게 따라와 어긋나 보이지 않게
  const [moving, setMoving] = useState(false)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) return void (first.current = false)
    setMoving(true)
    const t = window.setTimeout(() => setMoving(false), 450)
    return () => window.clearTimeout(t)
  }, [target])
  const follow = moving ? MOVE : { duration: 0 }
  const card = useRef<HTMLDivElement>(null)
  // 어두운 바깥이나 말풍선을 눌러도 아래 화면의 '바깥 누르면 닫기'(window pointerdown)가 반응하지 않게 막는다 (진행한 단계가 되돌아가지 않게)
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = root.current
    if (!el) return
    const stop = (e: Event) => e.stopPropagation()
    el.addEventListener('pointerdown', stop)
    return () => el.removeEventListener('pointerdown', stop)
  }, [])
  useEffect(() => {
    let raf = 0
    const tick = () => {
      const el = document.querySelector(target)
      const r = el?.getBoundingClientRect()
      // 모서리 값은 축소(zoom) · 크기 변환(scale) 전 값이라, 화면에 보이는 크기 비율만큼 줄여 맞춘다
      const scale = el instanceof HTMLElement && el.offsetWidth > 0 && r ? r.width / el.offsetWidth : 1
      const round = el ? (parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0) * scale : 0
      const next = r && r.width > 0 && r.height > 0 ? place(r, WIDTH, card.current?.offsetHeight ?? 150, pad, round, (anchor && document.querySelector(anchor)?.getBoundingClientRect()) || r) : null
      setFound(next !== null)
      if (next) setPos((p) => (p?.key === next.key ? p : next))
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, anchor, pad])
  // Esc로도 닫는다
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onSkip()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onSkip])

  return createPortal(
    <div ref={root} data-theme="light" className="pointer-events-none fixed inset-0 z-[70]">
      {pos && (
        <>
          {/* 강조 칸: 단계가 바뀌면 새 대상으로 미끄러지듯 옮겨 가며 크기를 바꾼다 (어두운 층은 그대로 이어진다) */}
          <motion.div
            aria-hidden
            className="absolute shadow-[0_0_0_9999px_rgba(17,17,17,0.45)]"
            initial={{ ...pos.hl, borderRadius: pos.radius, opacity: 0 }}
            animate={{ ...pos.hl, borderRadius: pos.radius, opacity: 1 }}
            transition={{ ...follow, opacity: { duration: 0.18 } }}
          />
          {/* 강조 칸 바깥 네 면을 덮는 투명 막: 바깥 클릭을 받아서 버린다. 강조 칸 안은 비워 두어 대상은 그대로 누를 수 있다 */}
          <div aria-hidden className="pointer-events-auto absolute inset-x-0 top-0" style={{ height: pos.hl.top }} />
          <div aria-hidden className="pointer-events-auto absolute inset-x-0 bottom-0" style={{ top: pos.hl.top + pos.hl.height }} />
          <div aria-hidden className="pointer-events-auto absolute left-0" style={{ top: pos.hl.top, height: pos.hl.height, width: pos.hl.left }} />
          <div aria-hidden className="pointer-events-auto absolute right-0" style={{ top: pos.hl.top, height: pos.hl.height, left: pos.hl.left + pos.hl.width }} />
          {/* 말풍선: 자리는 강조 칸과 같은 움직임으로 따라가고, 대상을 기다리는 동안은 살짝 숨는다 */}
          <motion.div
            ref={card}
            role="dialog"
            aria-label="체험 가이드"
            className="pointer-events-auto absolute rounded-2xl bg-[linear-gradient(135deg,#f2f8ff,#f6f3ff_55%,#fdf6f4)] p-4"
            style={{ width: WIDTH }}
            initial={{ left: pos.left, top: pos.top + 6, opacity: 0 }}
            animate={{ left: pos.left, top: pos.top, opacity: found ? 1 : 0 }}
            transition={{ ...follow, opacity: { duration: 0.18 } }}
          >
            {/* 꼬리: 대상 쪽 가장자리에 45도 돌린 작은 네모 */}
            <motion.span
              aria-hidden
              className="absolute size-3 rotate-45 rounded-[2px] bg-[#f4f5ff]"
              animate={
                pos.side === 'right' ? { left: -5, top: pos.tip - 6 }
                : pos.side === 'left' ? { left: WIDTH - 7, top: pos.tip - 6 }
                : pos.side === 'top' ? { top: (card.current?.offsetHeight ?? 0) - 7, left: pos.tip - 6 }
                : { top: -5, left: pos.tip - 6 }
              }
              transition={follow}
            />
            {/* 내용: 단계가 바뀌면 짧게 겹쳐 사라지고 나타난다 */}
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={step} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.16, ease: 'easeOut' }}>
                {/* 제목 · 단계 수 (새 질문 메뉴 머리줄과 같은 톤) → 본문 → (있으면) 오른쪽 아래 버튼 */}
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-[14px] font-semibold text-paper">{title}</p>
                  <span className="text-[12px] text-mute tabular-nums">
                    {step} / {total}
                  </span>
                </div>
                <p className="mt-1 text-[14px] leading-relaxed break-keep text-pretty text-soft">{text}</p>
                {/* 버튼은 '다음' · '완료'가 있는 단계에만. 나머지는 직접 눌러서 넘어가고, 그만두려면 Esc */}
                {action && (
                  <div className="mt-3 flex justify-end">
                    <button type="button" onClick={action.onClick} className="h-8 rounded-lg bg-toss px-3.5 text-[13px] font-semibold text-white transition-colors hover:bg-toss-hover">
                      {action.label}
                    </button>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </motion.div>
        </>
      )}
    </div>,
    document.body,
  )
}
