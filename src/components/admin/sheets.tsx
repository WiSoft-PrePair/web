import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import { type Tag, TAGS } from '../../data/questions'
import { createQuestion, generateQuestions, MAX_QUESTION_LENGTH } from '../../lib/adminApi'
import { errorText } from '../../lib/useAdminData'
import { JOBS, type JobCode } from '../jobs'
import { Checkbox } from './parts'
import { focusGlow } from './styles'

// 무채색 입력 창 모양. 입력칸은 높이 40px, 모서리 8px로 통일하고 검은색은 실행 버튼에만 쓴다
const label = 'mb-2 block text-[13px] font-medium text-paper'
const input = `h-10 w-full rounded-lg border border-[#e1e4e8] bg-card px-3 text-[13px] text-paper ${focusGlow}`
const formButton = 'h-9 rounded-lg border px-4 text-[13px] font-medium disabled:cursor-not-allowed'

/** 입력 창 공통: 제목 + 내용 + 취소·확인. 움직임 없이 바로 열리고 닫힌다. 처리 중에는 두 번 누르지 못한다 */
function FormDialog({ title, submit, action, disabled = false, onClose, children }: { title: string; submit: string; action: () => Promise<void>; disabled?: boolean; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal()
  }, [])
  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy || disabled) return
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (err) {
      setError(errorText(err))
      setBusy(false)
    }
  }
  return (
    <dialog
      ref={dialog}
      role="dialog"
      aria-label={title}
      onClose={onClose}
      // 누르기 시작한 곳으로 판단한다: 글자를 끌어 고르다 바깥에서 손을 떼도 닫히지 않는다
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}
      className="m-auto w-[440px] max-w-[calc(100vw-32px)] rounded-2xl bg-card text-soft shadow-[0_8px_28px_rgba(20,24,32,0.14)] backdrop:bg-black/25"
    >
      <form onSubmit={onSubmit} className="p-5">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-[16px] font-medium text-paper">{title}</h2>
          <button type="button" aria-label="닫기" onClick={onClose} className="-mr-1.5 grid size-8 place-items-center text-mute hover:text-paper">
            <svg viewBox="0 0 16 16" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" aria-hidden><path d="m3.5 3.5 9 9m0-9-9 9" /></svg>
          </button>
        </div>
        <div className="space-y-5">{children}</div>
        {error && <p role="alert" className="mt-4 text-[13px] text-[#c92a38]">{error}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={onClose} className={`${formButton} border-[#e1e4e8] bg-card text-paper hover:bg-[#f6f7f9]`}>취소</button>
          <button type="submit" disabled={busy || disabled} className={`${formButton} border-transparent bg-[#252b36] text-white enabled:hover:bg-[#3a414e] disabled:opacity-50`}>{busy ? '처리 중' : submit}</button>
        </div>
      </form>
    </dialog>
  )
}

function Dropdown({ id, value, onChange, children }: { id: string; value: string; onChange: (value: string) => void; children: ReactNode }) {
  return (
    <span className="relative block">
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={`${input} cursor-pointer appearance-none pr-9 ${value ? '' : 'text-mute!'}`}>{children}</select>
      <svg aria-hidden viewBox="0 0 16 16" className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-mute" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"><path d="m4 6 4 4 4-4" /></svg>
    </span>
  )
}

/** AI로 질문 만들기: 직무·분류·개수를 고른다. 서버는 시작만 알려 주므로 만든 질문은 목록의 검토 대기에서 확인한다 */
export function GenerateCard({ onStarted, className = '' }: { onStarted: () => void; className?: string }) {
  const [jobs, setJobs] = useState<JobCode[]>([])
  const [tags, setTags] = useState<Tag[]>([...TAGS])
  const [count, setCount] = useState('10')
  const amount = Number(count)
  const counted = Number.isInteger(amount) && amount >= 1 && amount <= 50
  const valid = counted && jobs.length > 0 && tags.length > 0
  const check = (name: string, checked: boolean, onChange: () => void) => (
    <label key={name} className="flex h-8 cursor-pointer items-center gap-1.5 text-[13px] whitespace-nowrap text-soft has-checked:text-paper">
      <Checkbox compact checked={checked} onChange={onChange} />
      {name}
    </label>
  )
  // 네모난 칸으로 두면 아래 실행 버튼과 헷갈려 체크박스로 둔다. 직무와 분류는 같은 칸에 맞춰 위아래 시작 위치가 같다
  const legend = 'mb-1 block text-[13px] font-medium text-paper'
  const columns = 'grid grid-cols-3 gap-x-3 @md:grid-cols-4'
  const fields = (
    <div className="@container space-y-5">
      <fieldset>
        <legend className={legend}>직무</legend>
        <div className={columns}>
          {JOBS.map(({ code, title }) => check(title.split(' ')[0], jobs.includes(code), () => setJobs((now) => JOBS.map((j) => j.code).filter((c) => (c === code ? !now.includes(c) : now.includes(c))))))}
        </div>
      </fieldset>
      <fieldset>
        <legend className={legend}>분류</legend>
        <div className={columns}>
          {TAGS.map((tag) => check(tag, tags.includes(tag), () => setTags((now) => TAGS.filter((t) => (t === tag ? !now.includes(t) : now.includes(t))))))}
        </div>
      </fieldset>
      <div>
        <label htmlFor="generate-count" className={label}>분류별 개수</label>
        <input id="generate-count" type="number" inputMode="numeric" min={1} max={50} placeholder="1~50" value={count} onChange={(e) => setCount(e.target.value)} className={`${input} mt-3 block h-8! w-14! rounded-md! px-2.5! tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none`} />
      </div>
    </div>
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy || !valid) return
    setBusy(true)
    setError('')
    try {
      await generateQuestions(jobs, tags, amount)
      onStarted()
    } catch (err) {
      setError(errorText(err))
    }
    setBusy(false)
  }
  return (
    <form aria-label="AI 생성" onSubmit={onSubmit} className={className}>
      <h2 className="flex min-h-9 items-center text-[16px] font-medium text-paper">AI 생성</h2>
      <div className="mt-3">{fields}</div>
      <div className="mt-auto flex items-center justify-end gap-3 pt-5">
        {error && <p role="alert" className="mr-auto text-[13px] text-[#c92a38]">{error}</p>}
        <button type="submit" aria-label={busy ? '생성 중' : undefined} disabled={busy || !valid} className={`${formButton} relative border-transparent bg-[#252b36] text-white enabled:hover:bg-[#3a414e] ${busy ? '' : 'disabled:opacity-50'}`}>
          {/* 글자 자리를 남겨 두어 원이 돌 때도 버튼 폭이 그대로다 */}
          <span className={busy ? 'invisible' : ''}>생성</span>
          {busy && <span aria-hidden className="absolute inset-0 m-auto size-4 animate-spin rounded-full border-2 border-white/30 border-t-white motion-reduce:animate-none" />}
        </button>
      </div>
    </form>
  )
}

/** 질문을 직접 써서 추가한다. 추가하면 질문만 비우고 직무와 분류는 남겨, 같은 곳에 이어서 쓰기 쉽게 한다 */
export function AddCard({ onAdded, className = '' }: { onAdded: () => void; className?: string }) {
  const [job, setJob] = useState<JobCode | null>(null)
  const [tag, setTag] = useState<Tag>(TAGS[0])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy || !job || !text.trim()) return
    setBusy(true)
    setError('')
    try {
      await createQuestion(job, tag, text.trim())
      setText('')
      onAdded()
    } catch (err) {
      setError(errorText(err))
    }
    setBusy(false)
  }
  return (
    <form aria-label="직접 추가" onSubmit={onSubmit} className={className}>
      <h2 className="flex min-h-9 items-center text-[16px] font-medium text-paper">직접 추가</h2>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="add-job" className={label}>직무</label>
          <Dropdown id="add-job" value={job ?? ''} onChange={(value) => setJob(value as JobCode)}>
            {!job && <option value="" disabled>직무 선택</option>}
            {JOBS.map((j) => <option key={j.code} value={j.code}>{j.title}</option>)}
          </Dropdown>
        </div>
        <div>
          <label htmlFor="add-tag" className={label}>분류</label>
          <Dropdown id="add-tag" value={tag} onChange={(value) => setTag(value as Tag)}>
            {TAGS.map((t) => <option key={t} value={t}>{t}</option>)}
          </Dropdown>
        </div>
      </div>
      <div className="mt-5 flex min-h-[140px] flex-1 flex-col">
        <div className="flex justify-between">
          <label htmlFor="add-question" className={label}>질문</label>
          <span className="text-[12px] text-mute tabular-nums">{text.length}/{MAX_QUESTION_LENGTH}</span>
        </div>
        <textarea id="add-question" maxLength={MAX_QUESTION_LENGTH} value={text} onChange={(e) => setText(e.target.value)} className={`${input} block h-auto! flex-1 resize-none py-2.5 leading-[1.6]`} />
      </div>
      <div className="flex items-center justify-end gap-3 pt-5">
        {error && <p role="alert" className="mr-auto text-[13px] text-[#c92a38]">{error}</p>}
        <button type="submit" disabled={busy || !job || !text.trim()} className={`${formButton} border-transparent bg-[#252b36] text-white enabled:hover:bg-[#3a414e] disabled:opacity-50`}>{busy ? '추가 중' : '추가'}</button>
      </div>
    </form>
  )
}

/** 고른 질문을 한꺼번에 공개·비공개하기 전에 개수를 한 번 더 보여 준다 */
export function DecideSheet({ count, state, onClose, onDecide }: { count: number; state: 'PUBLIC' | 'HIDDEN'; onClose: () => void; onDecide: () => Promise<void> }) {
  const label = state === 'PUBLIC' ? '공개' : '비공개'
  return (
    <FormDialog title={`질문 ${count}개 ${label}`} submit={label} onClose={onClose} action={onDecide}>
      <p className="text-[13px] text-soft">{state === 'PUBLIC' ? '공개하면 바로 회원에게 배정될 수 있어요.' : '비공개로 바꾸면 회원에게 배정되지 않아요.'}</p>
    </FormDialog>
  )
}
