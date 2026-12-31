import { useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { Checkbox, ColumnSelect, LoadError, LoadingCard, Notice, Pager } from '../../components/admin/parts'
import { DecideSheet } from '../../components/admin/sheets'
import { card, tableHead, tableRow, toolButton, toolButtonLight } from '../../components/admin/styles'
import { type JobCode, jobTitle } from '../../components/jobs'
import { TAGS, type Tag } from '../../data/questions'
import { fetchRun, isActive, QUESTION_PAGE_SIZE, type RunDetail, setQuestionsState } from '../../lib/adminApi'
import { errorText, useAdmin, useAdminData, usePolling } from '../../lib/useAdminData'

/** 생성 한 건에서 만든 질문을 검토한다. 진행 중이면 1초마다 다시 읽는다 */
export default function AdminRun() {
  const { id = '' } = useParams()
  const { state } = useLocation()
  const { version } = useAdmin()
  const { data, error, reload } = useAdminData(`run:${id}:${version}`, () => fetchRun(id))
  // 다른 기록으로 옮겼을 때 이전 기록이 잠깐이라도 보이지 않게 한다
  const run = data?.id === id ? data : undefined
  const active = !!run && isActive(run)
  usePolling(active, reload, 1000)

  // 처음 여는 기록은 읽는 동안에도 목록에서 받은 직무로 제목을 먼저 보여, 제목과 표의 자리가 바뀌지 않게 한다
  const job = run?.job ?? (state as { job?: JobCode } | null)?.job
  return (
    <>
      <Link to="/admin/runs" className="mb-4 inline-flex h-8 items-center gap-1 text-[13px] text-mute transition-colors hover:text-paper">
        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m15 5-7 7 7 7" /></svg>
        질문 생성
      </Link>
      {run ? <Results key={id} run={run} active={active} /> : (
        <>
          <h1 className={`mb-6 min-h-9 pl-1 ${title}`}>{job && jobTitle(job)}</h1>
          {error ? <div className={card}><LoadError text={error} onRetry={() => void reload()} /></div> : <LoadingCard />}
        </>
      )}
    </>
  )
}

const title = 'text-[26px] leading-9 font-semibold tracking-[-0.02em] text-paper'
const headButton = 'flex h-8 w-8 items-center justify-center whitespace-nowrap text-paper'

/** 줄마다 있는 공개(✓)·비공개(✕). 생성 기록의 상태 표시와 구분되게 회색으로 둔다 */
function DecideButton({ label, question, d, onClick }: { label: string; question: string; d: string; onClick: () => void }) {
  return (
    <button type="button" aria-label={`${label}: ${question}`} title={label} onClick={onClick} className="grid size-8 place-items-center text-mute transition-colors hover:text-paper">
      <svg aria-hidden viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
    </button>
  )
}

/** 만든 질문 중 아직 공개할지 정하지 않은 것만 보인다. 정하면 목록에서 빠지고, 그 뒤로는 질문 관리에서 본다. 만드는 중에는 정하지 못한다 */
function Results({ run, active }: { run: RunDetail; active: boolean }) {
  const { running, refresh, notify, openGenerate } = useAdmin()
  // 정한 질문은 새 목록을 읽기 전에 바로 뺀다
  const [decided, setDecided] = useState<string[]>([])
  const items = run.items.flatMap((i) => (i.questionId && i.state === 'PENDING' && !decided.includes(i.questionId) ? [{ id: i.questionId, tag: i.tag, question: i.question }] : []))
  const total = run.items.filter((i) => i.questionId).length
  const failed = run.tags.filter((t) => t.step === 'FAILED').map((t) => t.tag)
  const [tag, setTag] = useState<Tag | null>(null)
  const [wantedPage, setPage] = useState(1)
  const [picked, setPicked] = useState<string[]>([])
  const [deciding, setDeciding] = useState<'PUBLIC' | 'HIDDEN' | null>(null)
  const [changing, setChanging] = useState(false)
  const shown = items.filter((i) => !tag || i.tag === tag)
  const pages = Math.max(1, Math.ceil(shown.length / QUESTION_PAGE_SIZE))
  const page = Math.min(wantedPage, pages)
  const rows = shown.slice((page - 1) * QUESTION_PAGE_SIZE, page * QUESTION_PAGE_SIZE)
  const columns = `grid items-center gap-x-3 px-4 @3xl:gap-x-5 @3xl:pl-6 ${active ? 'grid-cols-[minmax(0,1fr)] @3xl:grid-cols-[56px_minmax(0,1fr)]' : 'grid-cols-[20px_minmax(0,1fr)] @3xl:grid-cols-[20px_56px_minmax(0,1fr)_72px]'}`

  const toggle = (id: string) => setPicked((now) => (now.includes(id) ? now.filter((p) => p !== id) : [...now, id]))
  // 맨 위 체크박스는 다음 쪽까지 고른 분류의 질문을 모두 고른다
  const shownIds = shown.map((i) => i.id)
  const chosen = shownIds.filter((id) => picked.includes(id))
  const allPicked = chosen.length > 0 && chosen.length === shownIds.length

  const decideChosen = async (state: 'PUBLIC' | 'HIDDEN') => {
    await setQuestionsState(chosen, state)
    notify(`질문 ${chosen.length}개를 ${state === 'PUBLIC' ? '공개했어요' : '비공개로 바꿨어요'}`)
    setDeciding(null)
    setDecided((now) => [...now, ...chosen])
    setPicked([])
    refresh()
  }
  // 줄 버튼은 한 개만 바꾸고 알림에서 바로 되돌릴 수 있어 묻지 않는다
  const change = async (id: string, state: 'PUBLIC' | 'HIDDEN') => {
    if (changing) return
    setChanging(true)
    try {
      await setQuestionsState([id], state)
      notify(state === 'PUBLIC' ? '질문을 공개했어요' : '질문을 비공개로 바꿨어요', async () => {
        await setQuestionsState([id], 'PENDING')
        setDecided((now) => now.filter((d) => d !== id))
        refresh()
        notify('검토 대기로 되돌렸어요')
      })
      setDecided((now) => [...now, id])
      setPicked((now) => now.filter((p) => p !== id))
      refresh()
    } catch (err) {
      notify(`${state === 'PUBLIC' ? '공개하지' : '비공개로 바꾸지'} 못했어요. ${errorText(err)}`)
    } finally {
      setChanging(false)
    }
  }

  return (
    <section aria-label="만든 질문" className="min-w-0">
      {/* 위의 돌아가기와 떨어뜨리고 표에 가깝게 24px 위에 둔다. 버튼은 질문 관리의 검색창처럼 표 위 12px에 둔다 */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 pr-4 pl-1">
        <div className="flex items-baseline gap-2">
          <h1 className={title}>{jobTitle(run.job)}</h1>
          {/* 남은 검토 대기 / 저장한 질문 전체. 분류를 골라도 바뀌지 않는다 */}
          {!active && items.length > 0 && <span title={`검토 대기 ${items.length}개, 전체 ${total}개`} className="text-[13px] text-mute tabular-nums">({items.length}/{total})</span>}
        </div>
        {failed.length > 0 && (
          <div className="-mb-3 ml-auto flex flex-wrap items-center justify-end gap-2">
            <button type="button" disabled={running} onClick={() => openGenerate({ job: run.job, tags: failed })} className={`${toolButton} ${toolButtonLight}`}>실패한 분류 다시 생성</button>
          </div>
        )}
      </div>
      <div className={`${card} @container`}>
        {items.length > 0 && (
          <div className={`${tableHead} ${columns}`}>
            {!active && <Checkbox compact aria-label="모두 선택" disabled={shownIds.length === 0} checked={allPicked} mixed={chosen.length > 0 && !allPicked} onChange={() => setPicked(chosen.length > 0 ? [] : shownIds)} />}
            <div className="flex items-center @3xl:contents">
              <ColumnSelect label="분류" value={tag ?? ''} onChange={(value) => { setTag(TAGS.find((t) => t === value) ?? null); setPage(1); setPicked([]) }}
                options={[{ value: '', label: '전체 분류', count: items.length }, ...TAGS.map((t) => ({ value: t, label: t, count: items.filter((i) => i.tag === t).length }))]}
              />
              {/* 고른 질문이 있을 때만 개수와 버튼이 나온다. 버튼은 아래 두 아이콘과 폭·간격이 같아 바로 위에 온다 */}
              {chosen.length > 0 ? <span className="ml-5 text-paper tabular-nums @3xl:ml-0">{chosen.length}개 선택</span> : <span className="hidden @3xl:block">질문</span>}
              {chosen.length > 0 && (
                <div className="ml-auto flex gap-1 @3xl:ml-0 @3xl:justify-center">
                  <button type="button" aria-label="고른 질문 공개" onClick={() => setDeciding('PUBLIC')} className={headButton}>공개</button>
                  <button type="button" aria-label="고른 질문 비공개" onClick={() => setDeciding('HIDDEN')} className={headButton}>비공개</button>
                </div>
              )}
            </div>
          </div>
        )}
        {shown.length === 0 && (
          <Notice busy={active && items.length === 0} text={active && items.length === 0 ? '질문을 만들고 있어요.' : total === 0 ? '저장된 질문이 없어요.' : tag && items.length > 0 ? '이 분류에는 검토할 질문이 없어요.' : '검토할 질문이 없어요.'}>
            {!active && items.length === 0 && total > 0 && <Link to={`/admin/questions?job=${run.job}`} className={`${toolButton} ${toolButtonLight} hover:bg-[#f3f4f6]`}>질문 관리에서 보기</Link>}
          </Notice>
        )}
        <ul>
          {rows.map((item) => (
            <li key={item.id} className={`min-h-[52px] last:rounded-b-[15px] ${tableRow} ${columns}`}>
              {!active && (
                <label className="cursor-pointer">
                  <Checkbox compact aria-label={`선택: ${item.question}`} checked={picked.includes(item.id)} onChange={() => toggle(item.id)} />
                </label>
              )}
              <span className="hidden whitespace-nowrap @3xl:block">{item.tag}</span>
              {/* 읽고 판단하는 화면이라 자르지 않는다. 고치는 일은 질문 관리에서만 한다 */}
              <p className="min-w-0 py-2.5 leading-6">{item.question}</p>
              {/* 좁은 화면은 질문 아래에 둔다 */}
              {!active && (
                <div className="col-start-2 mb-1.5 -ml-2 flex gap-1 @3xl:col-start-auto @3xl:m-0 @3xl:justify-center">
                  <DecideButton label="공개" question={item.question} d="m3 8.5 3.2 3.2L13 5" onClick={() => void change(item.id, 'PUBLIC')} />
                  <DecideButton label="비공개" question={item.question} d="m4 4 8 8m0-8-8 8" onClick={() => void change(item.id, 'HIDDEN')} />
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>
      {pages > 1 && (
        <div className="mt-6">
          <Pager compact page={page} pages={pages} onPage={(p) => { setPage(p); window.scrollTo(0, 0) }} />
        </div>
      )}
      {deciding && <DecideSheet count={chosen.length} state={deciding} onClose={() => setDeciding(null)} onDecide={() => decideChosen(deciding)} />}
    </section>
  )
}
