import { motion } from 'motion/react'
import { type ReactNode, useEffect, useRef } from 'react'

/** 화면 오른쪽에서 밀려 들어오고 나가는 상세 틀. 나가는 움직임은 쓰는 쪽에서 AnimatePresence로 감싸야 보인다. 뒤 목록과 메뉴를 그대로 누를 수 있다. 질문 관리와 세트 관리가 함께 쓴다 */
export function DetailDrawer({ name, current, onPrev, onNext, onClose, children }: {
  /** '질문', '세트' */
  name: string
  /** 지금 보는 것. 바뀌면 목록의 그 줄이 보이게 한다 */
  current: string | number
  /** 목록에서 앞뒤로 옮긴다. 더 없으면 undefined */
  onPrev?: () => void
  onNext?: () => void
  onClose: () => void
  children: ReactNode
}) {
  const panel = useRef<HTMLElement>(null)

  useEffect(() => {
    const previous = document.activeElement
    panel.current?.focus({ preventScroll: true })
    return () => {
      // 닫히는 동안 다른 칸을 눌렀으면 그 칸에 둔다
      if (document.activeElement === document.body && previous instanceof HTMLElement) previous.focus({ preventScroll: true })
    }
  }, [])
  // 이전·다음으로 넘긴 줄이 화면 밖에 있으면 목록이 따라온다
  useEffect(() => {
    document.querySelector('li [aria-current="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [current])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // 위에 창이 떠 있으면 그 창만 닫힌다
      if (e.key === 'Escape' && !document.querySelector('[role="dialog"]')) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const icon = 'grid size-8 place-items-center text-mute enabled:hover:text-paper disabled:opacity-30'
  return (
    <motion.aside
      initial={{ x: '100%' }}
      animate={{ x: 0, transition: { duration: 0.32, ease: [0.22, 1, 0.36, 1] } }}
      exit={{ x: '100%', transition: { duration: 0.22, ease: [0.4, 0, 1, 1] } }}
      ref={panel}
      tabIndex={-1}
      aria-label={`${name} 상세`}
      className="fixed inset-y-0 right-0 z-30 flex w-full max-w-[440px] flex-col overflow-hidden bg-card shadow-[-4px_0_24px_rgba(20,24,32,0.1)] outline-none"
    >
      <div className="flex h-16 shrink-0 items-center pr-4 pl-6">
        {/* 왼쪽 글자는 입력칸의 둥근 모서리에 맞춰 모두 4px 안쪽에서 시작한다 */}
        <h2 className="mr-auto pl-1 text-[16px] font-medium text-paper">{name} 상세</h2>
        <button type="button" aria-label={`이전 ${name}`} title={`이전 ${name}`} disabled={!onPrev} onClick={onPrev} className={icon}><Icon d="m10 3.5-4.5 4.5 4.5 4.5" /></button>
        <button type="button" aria-label={`다음 ${name}`} title={`다음 ${name}`} disabled={!onNext} onClick={onNext} className={icon}><Icon d="m6 3.5 4.5 4.5L6 12.5" /></button>
        <button type="button" aria-label="닫기" title="닫기" onClick={onClose} className={`${icon} ml-2`}><Icon d="m3.5 3.5 9 9m0-9-9 9" /></button>
      </div>
      {children}
    </motion.aside>
  )
}

const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 16 16" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
)

export const Info = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex min-h-9 items-center justify-between gap-4">
    <dt className="pl-1 text-mute">{label}</dt>
    <dd className="text-soft tabular-nums">{children}</dd>
  </div>
)
