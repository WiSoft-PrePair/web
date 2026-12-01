import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'

/**
 * 목록 화면 공용 검색 + 필터 탭 (텍스트·화상 면접 목록).
 * vertical: 넓은 화면 왼쪽 사이드바(세로), 아니면 목록 위 가로 줄.
 * compact: 목록 위 한 줄. 왼쪽은 지금 고른 필터 버튼(누르면 목록이 펼쳐짐), 오른쪽은 조용한 검색칸 (텍스트 면접 목록)
 */
export type FilterTab = { key: string; label: string; count: number }

export function ListFilters({
  query,
  onQuery,
  tabs,
  active,
  onTab,
  vertical = false,
  compact = false,
  placeholder = '질문 검색',
}: {
  query: string
  onQuery: (v: string) => void
  tabs: FilterTab[]
  active: string
  onTab: (key: string) => void
  vertical?: boolean
  compact?: boolean
  placeholder?: string
}) {
  if (compact) return <CompactFilters {...{ query, onQuery, tabs, active, onTab, placeholder }} />

  return (
    <>
      <label className="flex items-center gap-2 border-b border-line pb-2.5">
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-mute" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input
          type="search"
          aria-label={placeholder}
          placeholder={placeholder}
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          className="w-full bg-transparent text-[16px] text-paper sm:text-[13px] outline-none placeholder:text-dim [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <button type="button" aria-label="검색어 지우기" onClick={() => onQuery('')} className="shrink-0 text-mute transition-colors hover:text-paper">
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        )}
      </label>

      <div role="tablist" aria-label="필터" aria-orientation={vertical ? 'vertical' : 'horizontal'} className={`-mx-3 mt-4 flex gap-1 ${vertical ? 'flex-col' : 'overflow-x-auto'}`}>
        {tabs.map((t) => {
          const on = active === t.key
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => onTab(t.key)}
              // 선택 표시는 배경·선 없이 굵기와 진한 숫자로. 안 고른 탭 이름은 읽히도록 mute 유지
              className={`flex shrink-0 items-center justify-between gap-4 px-3 py-2 text-left text-[14px] transition-colors ${on ? 'font-semibold text-paper' : 'text-mute hover:text-soft'}`}
            >
              {t.label}
              <span className={`text-[12px] font-normal tabular-nums ${on ? 'text-paper' : 'text-dim'}`}>{t.count}</span>
            </button>
          )
        })}
      </div>
    </>
  )
}

/**
 * 필터를 다 늘어놓지 않고, 지금 고른 것만 버튼으로 보인다. 누르면 아래로 목록이 펼쳐지고 고르면 닫힌다.
 * 검색은 배경 없이 돋보기 + 글자칸만 (칩 줄보다 튀지 않게)
 */
function CompactFilters({
  query,
  onQuery,
  tabs,
  active,
  onTab,
  placeholder,
}: {
  query: string
  onQuery: (v: string) => void
  tabs: FilterTab[]
  active: string
  onTab: (key: string) => void
  placeholder: string
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <FilterMenu tabs={tabs} active={active} onTab={onTab} triggerClassName="-ml-3 px-3 py-1.5 text-[15px] font-semibold text-paper hover:bg-tint/[0.05]" />

      <label className="flex min-w-0 max-w-[180px] flex-1 items-center gap-2 text-mute transition-colors focus-within:text-paper">
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input
          type="search"
          aria-label={placeholder}
          placeholder={placeholder}
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          className="w-full bg-transparent text-[16px] text-paper outline-none placeholder:text-dim sm:text-[14px] [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <button type="button" aria-label="검색어 지우기" onClick={() => onQuery('')} className="shrink-0 text-mute transition-colors hover:text-paper">
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        )}
      </label>
    </div>
  )
}

/**
 * 필터 드롭다운: 지금 고른 것만 버튼으로 보이고, 누르면 아래로 목록이 펼쳐진다. 고르면 닫힌다.
 * triggerClassName으로 버튼 글자 크기·색을 쓰는 곳에 맞춘다 (목록 위 / 사이드바 머리말)
 * inline: 흰 카드를 띄우지 않고 그 자리에서 아래를 밀어내며 글자 줄로 펼친다 (사이드바)
 */
export function FilterMenu({ tabs, active, onTab, triggerClassName, inline = false, alignEnd = false }: { tabs: FilterTab[]; active: string; onTab: (key: string) => void; triggerClassName: string; inline?: boolean; alignEnd?: boolean }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  // 바깥을 누르거나 Esc를 누르면 닫는다
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])
  const current = tabs.find((t) => t.key === active) ?? tabs[0]

  return (
    <div ref={box} className="relative">
      <button type="button" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((v) => !v)} className={`flex items-center gap-1 rounded-lg transition-colors ${triggerClassName}`}>
        {current.label}
        <span className="font-normal opacity-70 tabular-nums">{current.count}</span>
        <motion.svg animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.2 }} viewBox="0 0 24 24" className="h-3.5 w-3.5 opacity-70" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="m6 9 6 6 6-6" />
        </motion.svg>
      </button>

      <AnimatePresence initial={false}>
        {open && inline && (
          <motion.ul
            role="listbox"
            aria-label="필터"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            {tabs.map((t) => {
              const on = t.key === active
              return (
                <li key={t.key}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={on}
                    onClick={() => {
                      onTab(t.key)
                      setOpen(false)
                    }}
                    className={`flex w-full items-center gap-2 py-1.5 pr-1 pl-2 text-left text-[13px] transition-colors ${on ? 'font-semibold text-toss' : t.count === 0 ? 'text-dim hover:text-mute' : 'text-sub hover:text-paper'}`}
                  >
                    <svg viewBox="0 0 24 24" className={`h-3.5 w-3.5 shrink-0 ${on ? '' : 'invisible'}`} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="m5 12.5 4.5 4.5L19 7.5" />
                    </svg>
                    <span className="flex-1">{t.label}</span>
                    <span className="text-[12px] font-normal text-mute tabular-nums">{t.count}</span>
                  </button>
                </li>
              )
            })}
          </motion.ul>
        )}
        {open && !inline && (
          <motion.ul
            role="listbox"
            aria-label="필터"
            data-theme="light"
            initial={{ opacity: 0, y: -6, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.96, transition: { duration: 0.12 } }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className={`absolute top-full z-20 mt-1.5 w-[168px] ${alignEnd ? 'right-0 origin-top-right' : 'left-0 origin-top-left'} rounded-xl bg-white p-1 shadow-[0_12px_32px_-12px_rgba(16,24,40,0.3)]`}
          >
            {tabs.map((t) => {
              const on = t.key === active
              return (
                <li key={t.key}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={on}
                    onClick={() => {
                      onTab(t.key)
                      setOpen(false)
                    }}
                    className={`group flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px] transition-colors ${on ? 'font-semibold text-toss' : t.count === 0 ? 'text-dim hover:text-mute' : 'text-sub hover:text-paper'}`}
                  >
                    <span className="flex-1">{t.label}</span>
                    <span className={`text-[11px] tabular-nums transition-colors ${on ? 'text-toss' : 'text-mute group-hover:text-soft'}`}>{t.count}</span>
                    <svg viewBox="0 0 24 24" className={`h-3.5 w-3.5 shrink-0 ${on ? 'text-toss' : 'invisible'}`} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="m5 12.5 4.5 4.5L19 7.5" />
                    </svg>
                  </button>
                </li>
              )
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  )
}
