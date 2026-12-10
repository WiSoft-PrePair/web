import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useId, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { interviewSets } from '../data/interviewSets'
import { fetchVideoQuota } from '../lib/videoApi'

const MAX_MB = 10

export default function InterviewPreparation({ open, onOpenChange, inline = false }: { open: boolean; onOpenChange: (open: boolean) => void; inline?: boolean }) {
  const [portfolio, setPortfolio] = useState<File | null>(null)
  const [fileError, setFileError] = useState('')
  const [dragging, setDragging] = useState(false)
  const [setNo, setSetNo] = useState<number | null>(interviewSets[0].setNo)
  // 오늘 남은 횟수 (패널을 열 때 서버에서 받는다. 못 받으면 표시하지 않음)
  const [quota, setQuota] = useState<{ remaining: number; limit: number } | null>(null)
  const navigate = useNavigate()
  const input = useRef<HTMLInputElement>(null)

  const panelId = useId()
  const container = useRef<HTMLDivElement>(null)
  const action = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    fetchVideoQuota().then(setQuota, () => setQuota(null))
  }, [open])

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
      // TODO: 포트폴리오 맞춤 질문은 서버가 생기면 파일을 올리고 받은 질문으로. 지금은 면접 화면에서 1세트 질문을 쓴다
      void navigate(portfolio ? '/app/interview/session?mode=portfolio' : `/app/interview/session?set=${setNo}`)
      return
    }
    setPortfolio(null)
    setFileError('')
    setDragging(false)
    setSetNo(interviewSets[0].setNo)
    onOpenChange(true)
  }

  return (
    <div ref={container} className={`relative flex flex-col ${inline ? 'mx-auto mt-5 w-full max-w-[320px] text-left' : 'mt-5 sm:mt-auto'}`}>
      <button
        ref={action}
        type="button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={onAction}
        // 패널이 열린 채 세트도 포트폴리오도 없거나, 오늘 남은 횟수가 없으면 넘어갈 수 없다
        disabled={open && ((!portfolio && setNo === null) || quota?.remaining === 0)}
        className={`order-last grid h-11 place-items-center rounded-xl bg-toss text-[14px] font-semibold text-white transition-colors hover:bg-toss-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-toss disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-toss ${inline && !open ? 'self-center px-6' : 'w-full px-3'}`}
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
            className={`z-20 mb-2 origin-bottom rounded-2xl bg-card px-4 pt-3 pb-5 shadow-[0_16px_40px_-12px_rgba(16,24,40,0.35)] ${inline ? '' : 'sm:absolute sm:inset-x-0 sm:bottom-full sm:min-w-[260px] sm:max-h-[calc(100svh-150px)] sm:overflow-y-auto'}`}
          >
            <div className="mx-1 pt-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-[15px] leading-none font-semibold text-paper">{quota?.remaining === 0 ? '오늘 면접을 모두 봤어요' : '어떤 질문을 받을까요?'}</h2>
                {quota && (
                  <span className="shrink-0 -translate-y-px text-[12px] leading-none text-mute tabular-nums" aria-label={`오늘 ${quota.limit}회 중 ${quota.remaining}회 남음`}>({quota.remaining}/{quota.limit})</span>
                )}
              </div>
              <p className="mt-2 text-[11.5px] leading-4 text-mute">{quota?.remaining === 0 ? '내일 다시 면접을 볼 수 있어요.' : '질문 5개, 예상 소요 시간은 10분이에요.'}</p>
            </div>

            <div
              role="radiogroup"
              aria-label="질문 세트"
              aria-disabled={portfolio !== null}
              className={`mt-3 grid grid-cols-3 gap-1 rounded-xl bg-toss/[0.06] p-1 ${portfolio ? 'opacity-40' : ''}`}
              onKeyDown={(event) => {
                const step = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1 : 0
                if (!step || portfolio) return
                event.preventDefault()
                const i = interviewSets.findIndex((s) => s.setNo === setNo)
                const next = interviewSets[(Math.max(i, 0) + (i < 0 ? 0 : step) + interviewSets.length) % interviewSets.length]
                setSetNo(next.setNo)
                event.currentTarget.querySelector<HTMLButtonElement>(`[data-set="${next.setNo}"]`)?.focus()
              }}
            >
              {interviewSets.map((s, i) => {
                // 포트폴리오를 올리면 맞춤 질문으로 가므로 세트는 고를 수 없다 (파일을 지우면 고르던 세트로 돌아감)
                const off = portfolio !== null
                const on = !off && s.setNo === setNo
                return (
                  <button
                    key={s.setNo}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    disabled={off}
                    tabIndex={on || (setNo === null && i === 0) ? 0 : -1}
                    data-set={s.setNo}
                    // 고른 세트를 다시 누르면 선택이 풀린다
                    onClick={() => setSetNo(on ? null : s.setNo)}
                    className={`h-9 min-w-0 truncate rounded-lg px-1 text-[13px] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-toss/40 ${on ? 'bg-white font-semibold text-toss shadow-[0_1px_3px_rgba(16,24,40,0.12)]' : off ? 'cursor-not-allowed font-medium text-mute' : 'font-medium text-mute hover:text-sub'}`}
                  >
                    {s.name}
                  </button>
                )
              })}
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
              // 파일이 없을 때는 박스 아무 곳이나 눌러 파일을 고른다 (키보드는 + 버튼으로)
              onClick={() => {
                if (!portfolio) input.current?.click()
              }}
              className={`group mt-[18px] flex min-w-0 items-center gap-1 rounded-xl border border-dashed py-1 pr-1.5 pl-3 transition-colors ${dragging ? 'border-toss bg-toss/[0.09]' : portfolio ? 'border-line' : 'cursor-pointer border-line hover:border-toss/40'}`}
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
                <p className={`text-[13px] leading-[18px] font-normal text-soft ${portfolio ? 'truncate' : ''}`} title={portfolio?.name}>
                  {portfolio ? portfolio.name : (
                    <>
                      <span className="block">포트폴리오 추가</span>
                      <span className="mt-0.5 block text-[10px] leading-4 whitespace-nowrap text-mute">(PDF · {MAX_MB}MB 이하)</span>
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
                  onClick={(event) => {
                    event.stopPropagation()
                    input.current?.click()
                  }}
                  aria-label={`포트폴리오 추가. 포트폴리오를 첨부하면, 선택한 유형 대신 포트폴리오 기반 질문으로 면접을 진행해요. PDF ${MAX_MB}MB 이하`}
                  title={`PDF · ${MAX_MB}MB 이하`}
                  className="grid h-10 w-10 shrink-0 translate-x-1.5 place-items-center rounded-md text-sub transition-colors duration-150 group-hover:text-toss active:text-toss-hover focus-visible:outline-2 focus-visible:outline-toss"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                </button>
              )}
            </div>
            {!portfolio && <p className="mt-2 px-1 text-[10px] leading-4 break-keep text-mute">포트폴리오를 첨부하면, 선택한 유형 대신 포트폴리오 기반 질문으로 면접을 진행해요.</p>}
            {fileError && <p role="alert" className="mt-2 text-[12px] text-[#f04452]">{fileError}</p>}
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  )
}
