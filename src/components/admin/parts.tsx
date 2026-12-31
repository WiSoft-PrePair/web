import { type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, useState } from 'react'
import type { QuestionState, RunStatus, RunTag } from '../../lib/adminApi'
import type { Tag } from '../../data/questions'
import { card, emptyText, field, pill, plainButton } from './styles'

/** 표 모서리가 둥글어 끝선에 맞추면 제목이 튀어나와 보인다. 그래서 4px 안쪽에 둔다 (생성 상세의 제목도 같다) */
export function PageHead({ title, desc, children }: { title: string; desc?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 pl-1">
      <div>
        <h1 className="text-[26px] leading-9 font-semibold tracking-[-0.02em] text-paper">{title}</h1>
        {desc && <p className="mt-1 text-[13px] text-mute">{desc}</p>}
      </div>
      {children && <div className="flex gap-2">{children}</div>}
    </div>
  )
}

const TONES = { blue: 'bg-toss/10 text-[#1b64c8]', gray: 'bg-tint/[0.06] text-soft', red: 'bg-[#f04452]/10 text-[#c92a38]' }
export function Badge({ tone, children }: { tone: keyof typeof TONES; children: ReactNode }) {
  return <span className={`inline-flex h-6 shrink-0 items-center rounded-md px-2 text-[12px] font-medium whitespace-nowrap ${TONES[tone]}`}>{children}</span>
}

export const TagBadge = ({ tag }: { tag: Tag }) => <Badge tone="gray">{tag}</Badge>

export function StateBadge({ state }: { state: QuestionState }) {
  if (state === 'PUBLIC') return null
  return state === 'PENDING' ? <Badge tone="blue">검토 대기</Badge> : <Badge tone="gray">비공개</Badge>
}

/** 정상으로 끝난 기록에는 표시를 붙이지 않는다. 눈에 띄어야 할 상태만 보인다 */
export function RunBadge({ status }: { status: RunStatus }) {
  if (status === 'DONE') return null
  if (status === 'RUNNING') return <Badge tone="blue">만드는 중</Badge>
  return <Badge tone="red">{status === 'PARTIAL' ? '일부 실패' : '실패'}</Badge>
}

const Chevron = ({ className }: { className: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m6 9 6 6 6-6" /></svg>
)

/** 브라우저 기본 화살표 대신 여백을 맞춘 화살표를 쓴다. small은 목록 위 필터용 */
export function Select({ small = false, className = '', children, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & { small?: boolean }) {
  return (
    <span className={`relative inline-flex items-center ${className}`}>
      <select {...rest} className={`w-full appearance-none ${field} ${small ? 'h-9 pr-8 pl-3 text-[13px] font-medium text-soft' : 'h-11 pr-9 pl-3.5'}`}>{children}</select>
      <Chevron className={`pointer-events-none absolute text-mute ${small ? 'right-2.5 size-3.5' : 'right-3 size-4'}`} />
    </span>
  )
}

/** mixed는 일부만 골랐다는 표시(–). 체크와 같은 색으로 채운다 */
export function Checkbox({ compact = false, mixed = false, ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'className'> & { compact?: boolean; mixed?: boolean }) {
  return (
    <span className="relative grid size-5 shrink-0 place-items-center">
      <input {...props} ref={(el) => { if (el) el.indeterminate = mixed }} type="checkbox" className={`peer appearance-none border-[#c9d0d8] bg-card transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-[#343a43]/15 ${compact ? 'size-[16px] rounded-[4px] border checked:border-[#414752] checked:bg-[#414752] indeterminate:border-[#414752] indeterminate:bg-[#414752]' : 'size-5 rounded-md border-[1.5px] checked:border-cta checked:bg-cta indeterminate:border-cta indeterminate:bg-cta'}`} />
      <svg viewBox="0 0 24 24" className={`pointer-events-none absolute text-white opacity-0 peer-checked:opacity-100 peer-indeterminate:opacity-100 ${compact ? 'size-3' : 'size-3.5'}`} fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={mixed ? 'M6 12h12' : 'm5 12.5 4.5 4.5L19 7.5'} /></svg>
    </span>
  )
}

/** busy면 글 위에 도는 원을 보인다 */
export function Notice({ text, busy = false, children }: { text: string; busy?: boolean; children?: ReactNode }) {
  return (
    <div className="flex min-h-72 flex-col items-center justify-center gap-5 px-6 text-center">
      {busy && <span aria-hidden className="size-6 animate-spin rounded-full border-2 border-[#252b36]/15 border-t-[#252b36] motion-reduce:animate-none" />}
      <p className="text-[13px] text-mute">{text}</p>
      {children}
    </div>
  )
}

export function LoadError({ text, onRetry }: { text: string; onRetry: () => void }) {
  return (
    <Notice text={`불러오지 못했어요. ${text}`}>
      <button type="button" onClick={onRetry} className={plainButton}>다시 불러오기</button>
    </Notice>
  )
}

/** 처음 읽는 동안의 자리 */
export function Loading({ rows = 6 }: { rows?: number }) {
  return (
    <div role="status" aria-label="불러오는 중" className="px-6 py-2">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="space-y-2.5 py-5">
          <span className="block h-3.5 animate-pulse rounded bg-tint/[0.06] motion-reduce:animate-none" style={{ width: `${78 - (i % 3) * 14}%` }} />
          <span className="block h-3 w-32 animate-pulse rounded bg-tint/[0.04] motion-reduce:animate-none" />
        </div>
      ))}
    </div>
  )
}
export const LoadingCard = ({ rows }: { rows?: number }) => <div className={card}><Loading rows={rows} /></div>

export function Pager({ page, pages, onPage, compact = false }: { compact?: boolean; page: number; pages: number; onPage: (page: number) => void }) {
  if (pages <= 1) return null
  const first = Math.max(1, Math.min(page - 2, pages - 4))
  const numbers = Array.from({ length: Math.min(5, pages) }, (_, i) => first + i)
  const item = compact
    ? 'grid size-9 place-items-center rounded-lg text-[13px] tabular-nums transition-colors disabled:opacity-30'
    : 'grid h-10 min-w-10 place-items-center text-[13px] tabular-nums transition-colors disabled:opacity-30'
  const current = compact ? 'bg-[#e7e9ed] font-medium text-paper' : 'font-medium text-paper'
  const arrow = (
    <svg aria-hidden viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="m9 6 6 6-6 6" />
    </svg>
  )
  return (
    <nav aria-label="쪽 이동" className={compact ? 'flex justify-center gap-1' : 'flex justify-center border-t border-[#eef0f3] py-3'}>
      <button type="button" aria-label="이전" disabled={page === 1} onClick={() => onPage(page - 1)} className={`${item} px-2 text-mute enabled:hover:text-paper`}>{compact ? <span className="rotate-180">{arrow}</span> : '이전'}</button>
      {numbers.map((n) => (
        <button key={n} type="button" aria-label={`${n}쪽`} aria-current={n === page ? 'page' : undefined} onClick={() => onPage(n)} className={`${item} ${n === page ? current : 'text-mute hover:text-paper'}`}>{n}</button>
      ))}
      <button type="button" aria-label="다음" disabled={page === pages} onClick={() => onPage(page + 1)} className={`${item} px-2 text-mute enabled:hover:text-paper`}>{compact ? arrow : '다음'}</button>
    </nav>
  )
}

const STATUS: Record<RunStatus, string> = { WAITING: '대기', RUNNING: '생성 중', DONE: '완료', PARTIAL: '일부 실패', FAILED: '실패' }

/** 분류 하나에서 저장한 개수. 만들지 않은 분류는 –, 실패한 분류는 ✕, 만드는 중이면 도는 원을 보인다 */
export function TagCount({ row }: { row: RunTag | undefined }) {
  if (!row) return <span className={emptyText}>–</span>
  if (row.step === 'FAILED') return <StatusIcon status="FAILED" />
  if (row.step === 'WAITING') return <span className={emptyText}>대기</span>
  return row.step === 'DONE' ? row.saved : <StatusIcon status="RUNNING" />
}

/** 상태 아이콘. 눈에 띄어야 할 실패만 빨강이고 나머지는 검정이다. 일부 실패도 ✕로 둔다: 어느 분류가 실패했는지는 분류 칸에 보인다. 마우스를 올리면 이름이 나온다 */
export function StatusIcon({ status }: { status: RunStatus }) {
  const label = STATUS[status]
  if (status === 'WAITING') return <span className={emptyText}>{label}</span>
  if (status === 'RUNNING') {
    return <span role="img" aria-label={label} title={label} className="inline-block size-4 -translate-y-px animate-spin rounded-full border-2 border-[#252b36]/15 border-t-[#252b36] align-middle motion-reduce:animate-none" />
  }
  const done = status === 'DONE'
  return (
    <span role="img" aria-label={label} title={label} className={`inline-block -translate-y-px align-middle ${done ? 'text-[#252b36]' : 'text-[#c92a38]'}`}>
      <svg aria-hidden viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d={done ? 'm3 8.5 3.2 3.2L13 5' : 'm4 4 8 8m0-8-8 8'} /></svg>
    </span>
  )
}

const STATE: Record<QuestionState, string> = { PENDING: '검토 대기', PUBLIC: '공개', HIDDEN: '비공개' }
/** 질문 상태 알약. 질문 관리 목록과 같은 회색 하나만 쓴다 */
export const StatePill = ({ state }: { state: QuestionState }) => (
  <span className={`${pill} bg-[#eceef1] text-soft`}>{STATE[state]}</span>
)

/** 누르면 목록이 열리고, 고르면 바로 바뀌는 상태 알약. 검토 대기로는 되돌리지 못한다 */
export function StateSelect({ state, label, title, disabled = false, onChange }: { state: QuestionState; label: string; title?: string; disabled?: boolean; onChange: (state: 'PUBLIC' | 'HIDDEN') => Promise<unknown> }) {
  const [busy, setBusy] = useState(false)
  return (
    <span title={title} className="relative z-10 inline-flex justify-self-center rounded-full transition-[filter] has-enabled:hover:brightness-95 has-focus-visible:ring-[3px] has-focus-visible:ring-[#343a43]/15">
      <StatePill state={state} />
      <select
        aria-label={label}
        value={state}
        disabled={disabled || busy}
        onChange={(e) => {
          setBusy(true)
          void onChange(e.target.value as 'PUBLIC' | 'HIDDEN').finally(() => setBusy(false))
        }}
        className="absolute inset-0 w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
      >
        {state === 'PENDING' && <option value="PENDING" disabled>{STATE.PENDING}</option>}
        <option value="PUBLIC">{STATE.PUBLIC}</option>
        <option value="HIDDEN">{STATE.HIDDEN}</option>
      </select>
    </span>
  )
}

/** 머리글 필터. 질문 현황의 직무 선택처럼 글자와 화살표만 보이고, 누르면 브라우저 기본 목록이 열린다 */
export function ColumnSelect({ label, value, options, onChange, centered = false }: {
  label: string
  value: string
  options: { value: string; label: string; count?: number }[]
  onChange: (value: string) => void
  centered?: boolean
}) {
  return (
    <span className="relative inline-flex h-9 w-fit items-center gap-1 transition-colors hover:text-paper focus-within:text-paper">
      <span aria-hidden>{label}</span>
      {/* 가운데 정렬한 칸은 글자만 가운데에 오도록 화살표를 바깥에 붙인다 */}
      <svg aria-hidden className={`size-3.5 ${centered ? 'absolute left-full ml-1' : ''}`} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="m4 6 4 4 4-4" />
      </svg>
      {value && <span aria-hidden className={`absolute top-2 size-1 rounded-full bg-[#788493] ${centered ? '-right-[22px]' : '-right-1'}`} />}
      <select
        aria-label={['질문', '생성일', '가입일'].includes(label) ? `${label} 정렬` : label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={`absolute inset-y-0 left-0 cursor-pointer opacity-0 ${centered ? 'w-[calc(100%+18px)]' : 'w-full'}`}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>{option.label}{option.count !== undefined && ` (${option.count})`}</option>
        ))}
      </select>
    </span>
  )
}
