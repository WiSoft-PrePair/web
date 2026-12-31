import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import { type Tag, TAGS } from '../../data/questions'
import { createQuestion, createVideoSet, MAX_QUESTION_LENGTH, MAX_SET_NAME_LENGTH, startRuns, VIDEO_SET_SIZE } from '../../lib/adminApi'
import { errorText } from '../../lib/useAdminData'
import { JOBS, type JobCode } from '../jobs'
import { focusNextField, oneLine } from './fields'
import { Checkbox } from './parts'
import { QuestionFields } from './QuestionFields'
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

export type GeneratePreset = { jobs: JobCode[]; tags: Tag[] }

/** AI로 질문 만들기: 직무·분류·개수를 고른다. preset이 null이면 닫힘 */
export function GenerateSheet({ preset, onClose, onStarted }: { preset: GeneratePreset | null; onClose: () => void; onStarted: (runId: string) => void }) {
  return preset && <GenerateForm preset={preset} onClose={onClose} onStarted={onStarted} />
}

/** 생성 창과 질문 생성 화면의 카드가 함께 쓰는 입력: 직무·분류·분류별 개수. 직무를 여러 개 고르면 직무마다 기록이 하나씩 생긴다 */
function useGenerateFields(preset: GeneratePreset) {
  const [jobs, setJobs] = useState(preset.jobs)
  const [tags, setTags] = useState(preset.tags)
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
  return { fields, valid, start: () => startRuns(jobs, tags, amount) }
}

function GenerateForm({ preset, onClose, onStarted }: { preset: GeneratePreset; onClose: () => void; onStarted: (runId: string) => void }) {
  const { fields, valid, start } = useGenerateFields(preset)
  return (
    <FormDialog title="AI 질문 생성" submit="생성" disabled={!valid} onClose={onClose} action={async () => onStarted((await start())[0].id)}>
      {fields}
    </FormDialog>
  )
}

/** 질문 생성 화면의 카드. 창을 열지 않고 바로 만든다. 생성 중에는 새로 시작하지 못한다 */
export function GenerateCard({ running, onStarted, className = '' }: { running: boolean; onStarted: () => void; className?: string }) {
  const { fields, valid, start } = useGenerateFields({ jobs: [], tags: [...TAGS] })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy || running || !valid) return
    setBusy(true)
    setError('')
    try {
      await start()
      onStarted()
    } catch (err) {
      setError(errorText(err))
    }
    setBusy(false)
  }
  const generating = busy || running
  return (
    <form aria-label="AI 생성" onSubmit={onSubmit} className={className}>
      <h2 className="flex min-h-9 items-center text-[16px] font-medium text-paper">AI 생성</h2>
      <div className="mt-3">{fields}</div>
      <div className="mt-auto flex items-center justify-end gap-3 pt-5">
        {error && <p role="alert" className="mr-auto text-[13px] text-[#c92a38]">{error}</p>}
        <button type="submit" aria-label={generating ? '생성 중' : undefined} disabled={generating || !valid} className={`${formButton} relative border-transparent bg-[#252b36] text-white enabled:hover:bg-[#3a414e] ${generating ? '' : 'disabled:opacity-50'}`}>
          {/* 글자 자리를 남겨 두어 원이 돌 때도 버튼 폭이 그대로다 */}
          <span className={generating ? 'invisible' : ''}>생성</span>
          {generating && <span aria-hidden className="absolute inset-0 m-auto size-4 animate-spin rounded-full border-2 border-white/30 border-t-white motion-reduce:animate-none" />}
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

/** 화상 면접 질문 세트를 직접 써서 추가한다. 이름과 질문을 모두 써야 추가된다. 고치는 일은 아래 목록에서 한다 */
export function AddSetCard({ onAdded, className = '' }: { onAdded: () => Promise<void>; className?: string }) {
  const [name, setName] = useState('')
  const [texts, setTexts] = useState<string[]>(() => Array(VIDEO_SET_SIZE).fill(''))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const questions = texts.map(oneLine)
  const valid = !!name.trim() && questions.every(Boolean)
  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy || !valid) return
    setBusy(true)
    setError('')
    try {
      // 아래 표에 새 세트가 나타날 때까지 원을 돌리고, 그때 입력을 비운다
      await createVideoSet(name.trim(), questions)
      await onAdded()
      setName('')
      setTexts(Array(VIDEO_SET_SIZE).fill(''))
    } catch (err) {
      setError(errorText(err))
    }
    setBusy(false)
  }
  // 세트 상세와 같은 상자를 쓴다. 넓은 화면은 이름표를 왼쪽에 두고, 상자 안의 글자를 아래 표의 질문 칸과 같은 선에서 시작한다(-13px)
  const row = 'md:grid md:grid-cols-[132px_minmax(0,1fr)] md:gap-x-5'
  const rowName = 'mb-2 block pl-1 text-[13px] font-medium text-paper md:mb-0 md:pt-[9px] md:pl-0 md:leading-[1.65]'
  return (
    <form aria-label="세트 추가" onSubmit={onSubmit} className={`p-5 sm:px-6 md:grid md:grid-cols-[minmax(0,1fr)_auto] md:items-end md:gap-x-6 md:py-6 ${className}`}>
      {/* 넓은 화면은 버튼을 질문 상자 옆에, 좁은 화면은 아래에 둔다 */}
      <div className="min-w-0">
        <label className={`mb-5 block md:mb-3 ${row}`}>
          <span className={rowName}>세트 이름</span>
          <span className="group relative block md:-ml-[13px]">
            <input readOnly={busy} placeholder="예: 프로젝트" spellCheck={false} maxLength={MAX_SET_NAME_LENGTH} value={name} onKeyDown={focusNextField} onChange={(e) => { setName(e.target.value); setError('') }} className={`block w-full rounded-lg border border-[#e1e4e8] bg-card py-2 pr-16 pl-3 text-[13px] leading-[1.65] text-paper placeholder:text-[#8b95a1] ${focusGlow}`} />
            <span aria-hidden className="absolute top-[9px] right-3 hidden text-[12px] leading-[1.65] text-mute tabular-nums group-focus-within:block">{name.length}/{MAX_SET_NAME_LENGTH}</span>
          </span>
        </label>
        <div role="group" aria-label="질문" className={row}>
          <span className={`${rowName} md:translate-y-px`}>질문</span>
          <QuestionFields texts={texts} readOnly={busy} placeholder="예: 간단하게 자기소개 부탁드립니다." counter onChange={setTexts} className="md:-ml-[13px]" />
        </div>
      </div>
      {/* 넓은 화면은 버튼 다음 줄에 두어, 오류가 떠도 버튼이 움직이지 않는다 */}
      {error && <p role="alert" className="mt-2 text-[13px] text-[#c92a38] md:order-last md:col-span-2 md:pl-[calc(132px+1.25rem)]">{error}</p>}
      <div className="mt-5 flex justify-end md:mt-0">
        <button type="submit" aria-label={busy ? '추가 중' : undefined} disabled={busy || !valid} className={`${formButton} relative border-transparent bg-[#252b36] text-white enabled:hover:bg-[#3a414e] ${busy ? '' : 'disabled:opacity-50'}`}>
          {/* 글자 자리를 남겨 두어 원이 돌 때도 버튼 폭이 그대로다 */}
          <span className={busy ? 'invisible' : ''}>추가</span>
          {busy && <span aria-hidden className="absolute inset-0 m-auto size-4 animate-spin rounded-full border-2 border-white/30 border-t-white motion-reduce:animate-none" />}
        </button>
      </div>
    </form>
  )
}
