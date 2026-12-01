import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useId, useRef, useState } from 'react'
import { useNavigate } from 'react-router'

const MAX_MB = 10
const DAILY_INTERVIEW_LIMIT = 3

export default function InterviewPreparation({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [portfolio, setPortfolio] = useState<File | null>(null)
  const [fileError, setFileError] = useState('')
  const [dragging, setDragging] = useState(false)
  const navigate = useNavigate()
  const input = useRef<HTMLInputElement>(null)

  const panelId = useId()
  const container = useRef<HTMLDivElement>(null)
  const action = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !container.current?.contains(event.target)) onOpenChange(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      onOpenChange(false)
      action.current?.focus()
    }
    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open, onOpenChange])

  const pick = (file: File | undefined) => {
    if (!file) return
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) return setFileError('PDF 파일만 첨부할 수 있어요.')
    if (file.size > MAX_MB * 1024 * 1024) return setFileError(`${MAX_MB}MB 이하 파일만 첨부할 수 있어요.`)
    setFileError('')
    setPortfolio(file)
  }

  const onAction = () => {
    if (open) {
      void navigate('/app/interview/session')
      return
    }
    setPortfolio(null)
    setFileError('')
    setDragging(false)
    onOpenChange(true)
  }

  return (
    <div ref={container} className="relative mt-5 flex flex-col lg:mt-auto">
      <button
        ref={action}
        type="button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={onAction}
        className="order-last grid h-11 w-full place-items-center rounded-xl bg-toss px-3 text-[14px] font-semibold text-white transition-colors hover:bg-toss-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-toss"
      >
        {open ? '기기 확인' : '화상 면접 시작'}
      </button>

      <AnimatePresence>
        {open && (
          <motion.section
            id={panelId}
            aria-label="화상 면접 준비"
            initial={{ opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="z-20 mb-2 origin-bottom rounded-2xl bg-card px-4 pt-3 pb-5 shadow-[0_16px_40px_-12px_rgba(16,24,40,0.35)] lg:absolute lg:inset-x-0 lg:bottom-full lg:max-h-[calc(100svh-150px)] lg:overflow-y-auto"
          >
            <div className="flex items-baseline justify-between gap-2 pt-1.5">
              <h2 className="text-[13px] leading-5 font-medium break-keep text-paper">
                질문 5개, 약 10분 소요
              </h2>
              <span className="shrink-0 text-[12px] leading-4 text-mute tabular-nums">{DAILY_INTERVIEW_LIMIT}회 남음</span>
            </div>

            <input
              ref={input}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(event) => {
                pick(event.currentTarget.files?.[0])
                event.currentTarget.value = ''
              }}
            />
            <div
              className={`mt-4 flex min-w-0 items-center gap-1 rounded-xl border border-dashed py-1 pr-1.5 pl-3 transition-colors ${dragging ? 'border-toss bg-toss/[0.09]' : 'border-line bg-toss/[0.04]'}`}
              onDragOver={(event) => {
                if (!event.dataTransfer.types.includes('Files')) return
                event.preventDefault()
                if (portfolio) {
                  event.dataTransfer.dropEffect = 'none'
                  return
                }
                event.dataTransfer.dropEffect = 'copy'
                setDragging(true)
              }}
              onDragLeave={(event) => {
                if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return
                setDragging(false)
              }}
              onDrop={(event) => {
                event.preventDefault()
                setDragging(false)
                if (portfolio) return
                if (event.dataTransfer.files.length > 1) {
                  setFileError('PDF는 한 개만 첨부할 수 있어요.')
                  return
                }
                pick(event.dataTransfer.files[0])
              }}
            >
              <div className="min-w-0 flex-1 py-1">
                <p className={`text-[12px] leading-4 font-normal text-soft ${portfolio ? 'truncate' : 'break-keep'}`} title={portfolio?.name}>
                  {portfolio ? portfolio.name : (
                    <>
                      포트폴리오 추가 <span className="text-[11px] text-mute">(선택)</span>
                      <span className="mt-0.5 block text-[10px] leading-3 text-mute">PDF {MAX_MB}MB 이하</span>
                    </>
                  )}
                </p>
              </div>
              {portfolio ? (
                <button
                  type="button"
                  aria-label="포트폴리오 파일 제거"
                  title="파일 제거"
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-md text-sub transition-colors duration-150 hover:text-paper focus-visible:outline-2 focus-visible:outline-toss"
                  onClick={() => {
                    setPortfolio(null)
                    setFileError('')
                  }}
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                    <path d="m6 6 12 12M18 6 6 18" />
                  </svg>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => input.current?.click()}
                  aria-label={`포트폴리오 추가 (선택). PDF ${MAX_MB}MB 이하`}
                  title={`PDF · ${MAX_MB}MB 이하`}
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-md text-sub transition-colors duration-150 hover:text-toss active:text-toss-hover focus-visible:outline-2 focus-visible:outline-toss"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                </button>
              )}
            </div>
            {fileError && <p role="alert" className="mt-2 text-[12px] text-[#f04452]">{fileError}</p>}
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  )
}
