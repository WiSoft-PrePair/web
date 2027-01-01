import { AnimatePresence } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Checkbox, ColumnSelect, LoadError, Loading, PageHead, Pager, StateSelect } from '../../components/admin/parts'
import { QuestionDrawer } from '../../components/admin/QuestionDrawer'
import { AddCard, DecideSheet, GenerateCard } from '../../components/admin/sheets'
import { card, tableHead, tableRow } from '../../components/admin/styles'
import { JOBS, jobTitle } from '../../components/jobs'
import { TAGS } from '../../data/questions'
import { type AdminQuestion, fetchAdminQuestions, MAX_KEYWORD_LENGTH, QUESTION_PAGE_SIZE, type QuestionQuery, type QuestionSort, type QuestionState, setQuestionsState } from '../../lib/adminApi'
import { dateTime, errorText, useAdmin, useAdminData } from '../../lib/useAdminData'

const STATE: Record<QuestionState, string> = { PUBLIC: '공개', HIDDEN: '비공개', PENDING: '검토 대기' }
const SORT: Record<QuestionSort, string> = { recent: '최신순', oldest: '오래된순' }
// 좁은 화면에서는 질문과 상태만 한 줄에 표시하고, 생성일을 숨기는 대신 정렬을 질문 머리글에 둔다.
const COLUMNS = 'grid grid-cols-[20px_minmax(0,1fr)_68px] gap-x-3 px-4 @3xl:grid-cols-[20px_104px_56px_minmax(0,1fr)_80px_72px] @3xl:gap-x-5 @3xl:pr-4 @3xl:pl-6'
const pickedButton = 'h-9 text-[12px] font-medium whitespace-nowrap text-soft transition-colors hover:text-paper'
const formCard = `${card} flex min-w-0 flex-col px-4 py-5 sm:px-6`
const oneOf = <T extends string>(value: string | null, list: readonly T[], fallback: T) => list.find((v) => v === value) ?? fallback

/** 주소의 조건을 읽는다: 새로고침·뒤로 가기·링크 공유에도 같은 목록이 보인다 */
function readQuery(params: URLSearchParams): QuestionQuery {
  return {
    job: JOBS.find((j) => j.code === params.get('job'))?.code ?? null,
    tag: TAGS.find((t) => t === params.get('tag')) ?? null,
    state: oneOf<QuestionState | ''>(params.get('state'), ['PENDING', 'PUBLIC', 'HIDDEN'], '') || null,
    sort: oneOf(params.get('sort'), ['recent', 'oldest'], 'recent'),
    keyword: params.get('q') ?? '',
    page: Math.max(1, Math.floor(Number(params.get('page'))) || 1),
  }
}

/** 질문을 만들고 검토하는 곳: 위에서 AI로 만들거나 직접 추가하고, 아래 목록에서 공개할지 정한다 */
export default function AdminQuestions() {
  const { version, refresh, notify } = useAdmin()
  const [params, setParams] = useSearchParams()
  const query = readQuery(params)
  const openId = params.get('id')
  const [picked, setPicked] = useState<string[]>([])
  const [deciding, setDeciding] = useState<'PUBLIC' | 'HIDDEN' | null>(null)
  const list = useRef<HTMLDivElement>(null)
  // 상태를 바꾸면 순서도 바뀐다. 바꾸기 전의 앞뒤 질문을 기억해 이전·다음이 보던 자리에서 이어지게 한다
  const [moved, setMoved] = useState<{ id: string; prev?: string; next?: string } | null>(null)

  const { data, error, loading, reload } = useAdminData(`${JSON.stringify(query)}:${version}`, () => fetchAdminQuestions(query))

  // 조건을 바꾸면 첫 쪽으로 돌아가고 선택과 상세를 닫는다
  const change = useCallback((name: string, value: string) => {
    setPicked([])
    setParams((now) => {
      const next = new URLSearchParams(now)
      for (const key of ['id', 'page', name]) next.delete(key)
      if (value) next.set(name, value)
      return next
    }, { replace: true })
  }, [setParams, setPicked])
  const open = useCallback((id: string | null) => {
    setMoved(null)
    setParams((now) => {
      const next = new URLSearchParams(now)
      if (id) next.set('id', id)
      else next.delete('id')
      return next
    }, { replace: true })
  }, [setParams, setMoved])
  const close = useCallback(() => open(null), [open])
  const onKeyword = useCallback((word: string) => change('q', word), [change])

  const items = data?.items ?? []
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / QUESTION_PAGE_SIZE))
  const all = data ? TAGS.reduce((sum, t) => sum + data.tagCounts[t], 0) : 0
  const index = items.findIndex((q) => q.id === openId)
  // 상세에 보이는 질문. 상태를 바꾸거나 쪽을 넘겨 목록에서 빠져도 보던 질문을 그대로 둔다
  const [shown, setShown] = useState<AdminQuestion | null>(null)
  const listed = items[index]
  if (!loading && listed && listed !== shown) setShown(listed)
  const opened = openId ? (shown?.id === openId ? shown : listed ?? shown) : null
  const markShown = (id: string, state: QuestionState) => setShown((now) => (now?.id === id ? { ...now, state } : now))
  const filtered = query.tag !== null || query.state !== null || query.keyword !== ''

  // 쪽 끝에서 이전·다음을 누르면 옆 쪽으로 옮기고, 그 목록을 읽은 뒤 첫(마지막) 질문을 연다
  const turning = useRef<{ page: number; last: boolean } | null>(null)
  const step = (by: 1 | -1) => {
    if (loading) return undefined
    const kept = moved?.id === openId ? moved : null
    const next = kept ? (by > 0 ? kept.next : kept.prev) : items[index + by]?.id
    if (next) return () => open(next)
    const page = query.page + by
    if ((index < 0 && !kept) || page < 1 || page > pages) return undefined
    return () => {
      turning.current = { page, last: by < 0 }
      setPicked([])
      setParams((now) => {
        const params = new URLSearchParams(now)
        params.set('page', String(page))
        return params
      }, { replace: true })
    }
  }
  useEffect(() => {
    const turn = turning.current
    if (!turn || loading || query.page !== turn.page) return
    turning.current = null
    const target = data?.items.at(turn.last ? -1 : 0)
    if (openId && target) open(target.id)
  }, [loading, data, query.page, openId, open])

  // 비공개 목록에서 마지막 줄을 공개하는 등으로 쪽이 줄면 남은 마지막 쪽으로 옮긴다
  useEffect(() => {
    if (!loading && data && query.page > pages) change('page', pages > 1 ? String(pages) : '')
  }, [loading, data, query.page, pages, change])

  // 목록에서 바꿀 때는 열어 둔 상세를 그대로 둔다
  const changeState = async ({ id, state: before }: AdminQuestion, state: 'PUBLIC' | 'HIDDEN') => {
    try {
      await setQuestionsState([id], state)
      // 검토 대기는 목록에서 다시 고를 수 없어 알림에서 되돌리게 한다
      notify(state === 'PUBLIC' ? '질문을 공개했어요' : '질문을 비공개로 바꿨어요', before === 'PENDING' ? async () => {
        await setQuestionsState([id], 'PENDING')
        markShown(id, 'PENDING')
        refresh()
        notify('검토 대기로 되돌렸어요')
      } : undefined)
      setPicked((now) => now.filter((p) => p !== id))
      markShown(id, state)
      if (id === openId) setMoved((now) => (now?.id === id ? now : { id, prev: items[index - 1]?.id, next: items[index + 1]?.id }))
      refresh()
      return true
    } catch (err) {
      notify(`${state === 'PUBLIC' ? '공개하지' : '비공개로 바꾸지'} 못했어요. ${errorText(err)}`)
      return false
    }
  }

  const decidePicked = async (state: 'PUBLIC' | 'HIDDEN') => {
    await setQuestionsState(picked, state)
    notify(`질문 ${picked.length}개를 ${state === 'PUBLIC' ? '공개했어요' : '비공개로 바꿨어요'}`)
    if (openId && picked.includes(openId)) markShown(openId, state)
    setDeciding(null)
    setPicked([])
    refresh()
  }

  // 검토 대기 목록에서 상세를 열어 처리했으면 다음 질문으로 넘어가 이어서 검토한다
  const reviewState = async (question: AdminQuestion, state: 'PUBLIC' | 'HIDDEN') => {
    const next = (items[index + 1] ?? items[index - 1])?.id ?? null
    if (await changeState(question, state) && query.state === 'PENDING') open(next)
  }

  const sort = {
    value: query.sort === 'recent' ? '' : query.sort,
    options: [{ value: '', label: SORT.recent }, { value: 'oldest', label: SORT.oldest }],
    onChange: (value: string) => change('sort', value),
  }
  const allPicked = items.length > 0 && items.every((q) => picked.includes(q.id))
  const toggle = (id: string) => setPicked((now) => (now.includes(id) ? now.filter((p) => p !== id) : [...now, id]))

  return (
    <>
      <PageHead title="질문 관리" />
      <div className="mb-8 grid gap-5 xl:grid-cols-2">
        <GenerateCard onStarted={() => notify('질문을 만들고 있어요. 잠시 뒤 검토 대기에서 확인해 주세요')} className={formCard} />
        <AddCard onAdded={() => { refresh(); notify('질문을 추가했어요') }} className={formCard} />
      </div>

      <div className="flex items-start gap-4">
        <div ref={list} className="min-w-0 flex-1 scroll-mt-6">
          <div className="mb-3 flex items-center justify-between gap-4 pr-4 pl-1">
            <h2 className="shrink-0 text-[16px] font-medium text-paper">질문 목록</h2>
            <KeywordInput value={query.keyword} onChange={onKeyword} />
          </div>
          <section aria-label="질문 목록" className={`${card} @container`}>
            <div className={`${COLUMNS} ${tableHead}`}>
              <Checkbox compact aria-label="이 쪽의 질문 모두 선택" disabled={loading || !items.length || !!error} checked={allPicked} mixed={picked.length > 0 && !allPicked} onChange={() => setPicked(picked.length > 0 ? [] : items.map((q) => q.id))} />
              <div className="flex justify-between @3xl:contents">
                <ColumnSelect label="직무" value={query.job ?? ''} onChange={(value) => change('job', value)}
                  options={[{ value: '', label: '전체 직무' }, ...JOBS.map(({ code, title }) => ({ value: code, label: title }))]}
                />
                <ColumnSelect label="분류" value={query.tag ?? ''} onChange={(value) => change('tag', value)}
                  options={[{ value: '', label: '전체 분류', count: all }, ...TAGS.map((tag) => ({ value: tag, label: tag, count: data?.tagCounts[tag] }))]}
                />
                <span className="hidden @3xl:block">질문</span>
                <div className={`@3xl:hidden ${picked.length > 0 ? 'invisible' : ''}`}>
                  <ColumnSelect label="질문" {...sort} />
                </div>
              </div>
              {/* 고른 질문이 있으면 상태·생성일 머리글 대신 할 일이 나온다. 좁은 화면은 옆의 질문 머리글 자리까지 쓴다 */}
              {picked.length > 0 ? (
                <div className="flex justify-end gap-4 @3xl:col-span-2 @3xl:pr-2">
                  <button type="button" aria-label="고른 질문 공개" onClick={() => setDeciding('PUBLIC')} className={pickedButton}>공개</button>
                  <button type="button" aria-label="고른 질문 비공개" onClick={() => setDeciding('HIDDEN')} className={pickedButton}>비공개</button>
                </div>
              ) : (
                <>
                  <div className="flex justify-center">
                    <ColumnSelect label="상태" value={query.state ?? ''} onChange={(value) => change('state', value)}
                      options={[{ value: '', label: '모든 상태' }, ...Object.entries(STATE).map(([value, label]) => ({ value, label }))]}
                      centered
                    />
                  </div>
                  <div className="hidden justify-center @3xl:flex">
                    <ColumnSelect label="생성일" {...sort} centered />
                  </div>
                </>
              )}
            </div>
            {error && !loading && <LoadError text={error} onRetry={() => void reload()} />}
            {!data && !error && <Loading />}
            {data && !error && items.length === 0 && (
              <div className="flex min-h-56 flex-col items-center justify-center gap-1">
                <p className="text-[13px] text-mute">{filtered ? '조건에 맞는 질문이 없어요.' : '질문이 없어요.'}</p>
                {filtered && (
                  <button
                    type="button"
                    onClick={() => setParams(query.job ? { job: query.job } : {}, { replace: true })}
                    className="group inline-flex items-center gap-1 rounded-sm py-2 text-[12px] font-medium text-mute transition-colors duration-[180ms] hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-toss/40"
                  >
                    조건 지우기
                    <span aria-hidden className="transition-transform duration-[180ms] ease-out group-hover:translate-x-[3px] motion-reduce:transform-none">→</span>
                  </button>
                )}
              </div>
            )}
            {data && !error && items.length > 0 && (
              <div aria-busy={loading} className={`transition-opacity ${loading ? 'opacity-60' : ''}`}>
                <ul>
                  {items.map((q) => (
                    <QuestionRow
                      key={q.id}
                      question={q}
                      picked={picked.includes(q.id)}
                      opened={q.id === openId}
                      onPick={toggle}
                      onOpen={open}
                      onChangeState={changeState}
                    />
                  ))}
                </ul>
              </div>
            )}
          </section>
          {data && !error && pages > 1 && (
            <div className="mt-6">
              <Pager compact page={query.page} pages={pages} onPage={(p) => { change('page', p > 1 ? String(p) : ''); list.current?.scrollIntoView() }} />
            </div>
          )}
        </div>

        {/* 주소로 바로 들어왔을 때는 움직이지 않는다 */}
        <AnimatePresence initial={false}>
          {opened && (
            <QuestionDrawer
              question={opened}
              onPrev={step(-1)}
              onNext={step(1)}
              onClose={close}
              onChangeState={reviewState}
            />
          )}
        </AnimatePresence>
      </div>
      {deciding && <DecideSheet count={picked.length} state={deciding} onClose={() => setDeciding(null)} onDecide={() => decidePicked(deciding)} />}
    </>
  )
}

/** 입력을 멈추고 0.3초 뒤에 검색한다. 한글은 글자 조합이 끝난 뒤에 센다 */
function KeywordInput({ value, onChange }: { value: string; onChange: (word: string) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [text, setText] = useState(value)
  const [composing, setComposing] = useState(false)
  // 밖에서 검색어가 바뀐 경우(조건 지우기, 뒤로 가기)에만 입력칸을 맞춘다
  const sent = useRef(value)
  useEffect(() => {
    if (sent.current === value) return
    sent.current = value
    setText(value)
  }, [value])
  useEffect(() => {
    if (composing || text.trim() === value) return
    const timer = window.setTimeout(() => {
      sent.current = text.trim()
      onChange(text.trim())
    }, 300)
    return () => window.clearTimeout(timer)
  }, [text, composing, value, onChange])
  return (
    <div className="flex h-9 w-full max-w-[224px] min-w-0 items-center gap-2 border-b border-[#d9dfe6] text-soft transition-colors focus-within:border-[#aab2bd]">
      <svg viewBox="0 0 24 24" className="size-4 shrink-0 text-mute" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
      <input
        ref={input}
        type="search"
        aria-label="질문 검색"
        placeholder="질문 검색"
        maxLength={MAX_KEYWORD_LENGTH}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onCompositionStart={() => setComposing(true)}
        onCompositionEnd={() => setComposing(false)}
        className="w-full min-w-0 bg-transparent text-[13px] outline-none placeholder:text-mute [&::-webkit-search-cancel-button]:hidden"
      />
      {text && (
        <button
          type="button"
          aria-label="검색어 지우기"
          className="grid size-7 shrink-0 place-items-center text-mute transition-colors hover:text-soft"
          onClick={() => {
            setText('')
            setComposing(false)
            sent.current = ''
            onChange('')
            input.current?.focus()
          }}
        >
          <svg aria-hidden className="size-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
            <path d="m4 4 8 8m0-8-8 8" />
          </svg>
        </button>
      )}
    </div>
  )
}

function QuestionRow({ question: q, picked, opened, onPick, onOpen, onChangeState }: {
  question: AdminQuestion
  picked: boolean
  opened: boolean
  onPick: (id: string) => void
  onOpen: (id: string) => void
  onChangeState: (question: AdminQuestion, state: 'PUBLIC' | 'HIDDEN') => Promise<unknown>
}) {
  return (
    <li className={`${COLUMNS} ${tableRow} relative h-[52px] items-center last:rounded-b-[15px] ${opened ? 'bg-[#f5f6f8]' : ''}`}>
      <label className="relative z-10 cursor-pointer">
        <Checkbox compact aria-label={`선택: ${q.question}`} checked={picked} onChange={() => onPick(q.id)} />
      </label>
      <div className="hidden text-[13px] text-soft @3xl:contents">
        <span className="whitespace-nowrap">{jobTitle(q.job)}</span>
        <span className="whitespace-nowrap">{q.tag}</span>
      </div>
      <button
        type="button"
        title={q.question}
        aria-current={opened || undefined}
        onClick={() => onOpen(q.id)}
        className={`min-w-0 text-left text-[13px] leading-6 font-normal transition-colors before:absolute before:inset-0 hover:text-paper ${q.state === 'HIDDEN' ? 'text-mute' : 'text-soft'}`}
      >
        <span className="block truncate">{q.question}</span>
      </button>
      {/* 줄 전체를 덮은 상세 열기 위에 있어, 눌러도 상세는 열리지 않는다 */}
      <StateSelect state={q.state} label={`상태 바꾸기: ${q.question}`} onChange={(state) => onChangeState(q, state)} />
      <time dateTime={q.createdAt} className="hidden text-center tabular-nums @3xl:block">{dateTime(q.createdAt).split(' ')[0]}</time>
    </li>
  )
}
