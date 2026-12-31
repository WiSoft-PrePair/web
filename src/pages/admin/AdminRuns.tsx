import { Link, useSearchParams } from 'react-router'
import { LoadError, LoadingCard, Notice, PageHead, Pager, StatusIcon, TagCount } from '../../components/admin/parts'
import { AddCard, GenerateCard } from '../../components/admin/sheets'
import { card, emptyText, tableHead, tableLine, tableRow } from '../../components/admin/styles'
import { jobTitle } from '../../components/jobs'
import { TAGS } from '../../data/questions'
import { fetchRuns } from '../../lib/adminApi'
import { dateTime, useAdmin, useAdminData, usePolling } from '../../lib/useAdminData'

// 직무 → 분류 네 칸 → 검토 대기·합계 → 상태·생성일 순서. 공개·비공개 수는 상세에서 본다. 좁은 화면은 직무와 상태 아래에 나머지를 쌓는다
const COLUMNS = '@min-[716px]:grid @min-[716px]:grid-cols-[minmax(116px,148px)_repeat(7,minmax(52px,1fr))_minmax(106px,1.55fr)] @min-[716px]:items-center @min-[716px]:gap-0 @min-[716px]:pr-0 @min-[716px]:pl-6'

const PAGE_SIZE = 10
const formCard = `${card} flex min-w-0 flex-col px-4 py-5 sm:px-6`

/** 질문을 만드는 곳: 직접 추가, AI 생성, 지금까지의 AI 생성 목록 */
export default function AdminRuns() {
  const { version, running, started, refresh, notify } = useAdmin()
  const { data, error, reload } = useAdminData(`runs:${version}`, fetchRuns)
  usePolling(running, reload, 1000)

  // 쪽 번호를 주소에 둔다: 상세를 보고 뒤로 가도 보던 쪽이 그대로다
  const [params, setParams] = useSearchParams()
  const pages = Math.max(1, Math.ceil((data?.length ?? 0) / PAGE_SIZE))
  const page = Math.min(pages, Math.max(1, Math.floor(Number(params.get('page'))) || 1))

  return (
    <>
      <PageHead title="질문 생성" />
      <div className="mb-8 grid gap-5 xl:grid-cols-2">
        <GenerateCard running={running} onStarted={() => { started(); void reload() }} className={formCard} />
        <AddCard onAdded={() => { refresh(); notify('질문을 추가했어요. 질문 관리에서 볼 수 있어요') }} className={formCard} />
      </div>
      <h2 className="mb-3 pl-1 text-[16px] font-medium text-paper">생성 기록</h2>
      {!error && !data && <LoadingCard rows={3} />}
      {(error || data) && (
        <section aria-label="생성 기록" className={`${card} @container relative overflow-hidden`}>
          {error && !data && <LoadError text={error} onRetry={() => void reload()} />}
          {data?.length === 0 && <Notice text="AI로 생성한 기록이 없어요." />}
          {/* 분류별 개수 | 검토 대기·합계 | 상태·생성일을 나누는 세로선 */}
          {!!data?.length && (
            <div aria-hidden className={`pointer-events-none absolute inset-0 hidden ${COLUMNS}`}>
              <span className={`col-start-6 ${tableLine}`} />
              <span className={`col-start-8 ${tableLine}`} />
            </div>
          )}
          {!!data?.length && (
            <div aria-hidden className={`hidden text-center ${tableHead} ${COLUMNS}`}>
              <span className="text-left">직무</span>
              {TAGS.map((tag) => <span key={tag}>{tag}</span>)}
              <span>검토 대기</span>
              <span>합계</span>
              <span>상태</span>
              <span>생성일</span>
            </div>
          )}
          <ul>
            {data?.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((run) => {
              const saved = run.tags.reduce((sum, t) => sum + t.saved, 0)
              return (
                <li key={run.id} className={tableRow}>
                  <Link to={`/admin/runs/${run.id}`} state={{ job: run.job }} className={`flex min-h-[51px] flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4 tabular-nums transition-colors hover:bg-[#fafbfc] @min-[716px]:py-0 ${COLUMNS}`}>
                    <span>{jobTitle(run.job)}</span>
                    <span className="order-2 grid w-full grid-cols-4 @min-[716px]:order-none @min-[716px]:contents">
                      {TAGS.map((tag) => (
                        <span key={tag} className="@min-[716px]:text-center">
                          <span className="mb-1 block text-[12px] text-mute @min-[716px]:sr-only">{tag}</span>
                          <TagCount row={run.tags.find((t) => t.tag === tag)} />
                        </span>
                      ))}
                    </span>
                    {[
                      { label: '검토 대기', count: run.pending },
                      { label: '합계', count: saved },
                    ].map(({ label, count }) => (
                      <span key={label} className={`order-3 @min-[716px]:order-none @min-[716px]:text-center ${count ? '' : emptyText}`}><span className="text-mute @min-[716px]:sr-only">{label} </span>{count || '–'}</span>
                    ))}
                    <span className="ml-auto @min-[716px]:ml-0 @min-[716px]:text-center"><StatusIcon status={run.status} /></span>
                    <time dateTime={run.startedAt} className="order-3 whitespace-nowrap @min-[716px]:order-none @min-[716px]:text-center">{dateTime(run.startedAt)}</time>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      )}
      {pages > 1 && (
        <div className="mt-6">
          <Pager compact page={page} pages={pages} onPage={(p) => { setParams(p > 1 ? { page: String(p) } : {}); window.scrollTo(0, 0) }} />
        </div>
      )}
    </>
  )
}
