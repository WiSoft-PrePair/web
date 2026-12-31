import { useState } from 'react'
import { Link } from 'react-router'
import { LoadError, LoadingCard, PageHead } from '../../components/admin/parts'
import { card, dottedLine, emptyText, tableHead, tableLine, tableRow } from '../../components/admin/styles'
import { type JobCode, jobTitle } from '../../components/jobs'
import { TAGS } from '../../data/questions'
import { fetchStock } from '../../lib/adminApi'
import { useAdmin, useAdminData } from '../../lib/useAdminData'

// 넓은 화면은 표처럼 칸을 맞추고, 좁은 화면은 직무 아래에 분류 네 칸을 둔다
const COLUMNS = 'md:grid md:grid-cols-[148px_repeat(8,minmax(60px,1fr))] md:items-center md:pr-0'

const colors = ['#3182f6', '#75b5c1', '#979acb', '#b5c5da']

export default function AdminStock() {
  const [selectedJob, setSelectedJob] = useState<JobCode | null>(null)
  const { version } = useAdmin()
  const { data, error, reload } = useAdminData(`stock:${version}`, fetchStock)

  const rows = data?.map(({ job, tags }) => {
    const published = TAGS.reduce((sum, tag) => sum + tags[tag].PUBLIC, 0)
    const hidden = TAGS.reduce((sum, tag) => sum + tags[tag].HIDDEN, 0)
    const pending = TAGS.reduce((sum, tag) => sum + tags[tag].PENDING, 0)
    return { job, tags, published, hidden, pending, total: published + hidden + pending }
  })
  const selected = selectedJob ? rows?.filter((row) => row.job === selectedJob) : rows
  const total = selected?.reduce((sum, row) => sum + row.published, 0) ?? 0

  const max = Math.max(1, ...(rows ?? []).map((row) => row.published))
  const distribution = TAGS.map((tag, i) => {
    const count = selected?.reduce((sum, row) => sum + row.tags[tag].PUBLIC, 0) ?? 0
    return { tag, count, color: colors[i], percent: total ? (count / total) * 100 : 0 }
  })
  let end = 0
  const stops = distribution.map(({ color, percent }) => {
    const start = end
    end += percent
    return `${color} ${start}% ${end}%`
  })

  return (
    <>
      <PageHead title="질문 현황" />
      {error && !rows && <div className={card}><LoadError text={error} onRetry={() => void reload()} /></div>}
      {!error && !rows && <LoadingCard />}
      {rows && (
        <div className="space-y-6">
          <div className="grid gap-5 xl:grid-cols-2">
            <section className={`${card} min-w-0 px-4 py-5 sm:px-6`}>
              <h2 className="flex min-h-9 items-center text-[16px] font-medium text-paper">직무별 공개 질문</h2>
              <div className="relative mt-3 grid grid-cols-6">
                <div aria-hidden className="pointer-events-none absolute inset-x-0 top-[24px] flex h-[144px] flex-col justify-between">
                  {[0, 1, 2, 3, 4].map((i) => <span key={i} className="border-b border-dashed border-[#e9edf2] last:border-solid last:border-[#d9dfe6]" />)}
                </div>
                {rows.map(({ job, published: count }) => {
                  const name = jobTitle(job).split(' ')[0]
                  return (
                    <div key={job} className="group relative cursor-default text-center text-soft">
                      <span className="flex h-[168px] flex-col items-center justify-end">
                        <span className={`h-[24px] text-[13px] font-medium tabular-nums ${count ? 'text-soft' : 'text-mute'}`}>{count}</span>
                        <span className="w-[40%] max-w-9 rounded-t-md bg-toss transition-colors group-hover:bg-[#2673e6]" style={{ height: `${count / max * 144}px` }} />
                      </span>
                      <span className="mt-3 block text-[11px] font-medium sm:text-[13px]">{name === '프론트엔드' ? '프론트' : name}</span>
                    </div>
                  )
                })}
              </div>
            </section>

            <section className={`${card} flex min-w-0 flex-col px-4 py-5 sm:px-6`}>
              <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1">
                <h2 className="text-[16px] font-medium text-paper">분류별 공개 질문</h2>
                <span aria-hidden className={dottedLine} />
                <span className="relative inline-flex h-9 items-center gap-1 text-[12px] font-medium text-mute transition-colors hover:text-paper focus-within:text-paper">
                  <span aria-hidden>{selectedJob ? jobTitle(selectedJob) : '전체 직무'}</span>
                  <svg aria-hidden className="size-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m4 6 4 4 4-4" />
                  </svg>
                  <select
                    className="absolute inset-0 size-full cursor-pointer opacity-0"
                    aria-label="분류별 공개 질문 직무"
                    value={selectedJob ?? ''}
                    onChange={(event) => setSelectedJob(rows.find(({ job }) => job === event.target.value)?.job ?? null)}
                  >
                    <option value="">전체 직무</option>
                    {rows.map(({ job }) => <option key={job} value={job}>{jobTitle(job)}</option>)}
                  </select>
                </span>
              </div>
              <div className="flex flex-1 flex-wrap items-center justify-center gap-5 py-2 sm:gap-10">
                <div aria-hidden className="grid size-[112px] place-items-center rounded-full sm:size-[156px]" style={{ background: total ? `conic-gradient(${stops.join(',')})` : '#eef0f3' }}>
                  <div className="grid size-[78%] place-content-center rounded-full bg-card text-center">
                    <span className="text-[28px] leading-none font-semibold text-paper tabular-nums sm:text-[32px]">{total}</span>
                  </div>
                </div>
                <ul className="w-full max-w-[232px] min-w-[168px] flex-1 divide-y divide-dashed divide-[#e9edf2]">
                  {distribution.map(({ tag, percent, color, count }) => (
                    <li key={tag}>
                      <Link
                        to={`/admin/questions?tag=${encodeURIComponent(tag)}&state=PUBLIC${selectedJob ? `&job=${selectedJob}` : ''}`}
                        className="group grid h-[44px] grid-cols-[1fr_44px_48px] items-center gap-x-2 sm:grid-cols-[1fr_52px_56px] sm:gap-x-3 text-[13px] text-soft tabular-nums transition-colors hover:text-paper"
                      >
                        <span className="flex items-center gap-2 whitespace-nowrap">
                          <span className="size-2 shrink-0 rounded-full transition-transform group-hover:scale-125 motion-reduce:transition-none" style={{ backgroundColor: color }} />
                          {tag}
                        </span>
                        <span className="text-right font-medium text-soft transition-colors group-hover:text-paper">{count}개</span>
                        <span className="text-right text-[12px] text-mute">{total ? `${Number(percent.toFixed(1))}%` : '–'}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          </div>

          <section aria-label="직무별 질문 수" className={`${card} relative overflow-hidden`}>
            <div aria-hidden className={`pointer-events-none absolute inset-0 hidden px-6 ${COLUMNS}`}>
              <span className={`col-start-6 ${tableLine}`} />
              <span className={`col-start-9 ${tableLine}`} />
            </div>
            <div aria-hidden className={`hidden px-6 text-center ${tableHead} ${COLUMNS}`}>
              <span className="text-left">직무</span>
              {TAGS.map((tag) => <span key={tag}>{tag}</span>)}
              <span>공개</span>
              <span>비공개</span>
              <span>검토 대기</span>
              <span>합계</span>
            </div>
            <ul>
              {rows.map((row) => (
                <li key={row.job} className={`flex min-h-[52px] flex-wrap items-center gap-x-3 gap-y-3 px-4 py-4 tabular-nums sm:px-6 md:gap-x-0 md:py-0 ${tableRow} ${COLUMNS}`}>
                  <Link to={`/admin/questions?job=${row.job}`} className="grow font-normal text-soft transition-colors hover:text-paper md:flex md:items-center md:self-stretch">{jobTitle(row.job)}</Link>
                  <div className="order-last grid w-full grid-cols-4 md:order-none md:contents">
                    {TAGS.map((tag) => {
                      const { PUBLIC, HIDDEN, PENDING } = row.tags[tag]
                      const count = PUBLIC + HIDDEN + PENDING
                      return (
                        <Link key={tag} to={`/admin/questions?job=${row.job}&tag=${encodeURIComponent(tag)}`} aria-label={`${jobTitle(row.job)} ${tag} ${count}개`} className={`transition-colors hover:text-paper md:flex md:items-center md:justify-center md:self-stretch ${count === 0 ? emptyText : 'text-soft'}`}>
                          <span className="mb-1 block text-[12px] text-mute md:hidden">{tag}</span>
                          {count || '–'}
                        </Link>
                      )
                    })}
                  </div>
                  <div className="order-1 grid w-full grid-cols-4 md:order-none md:contents">
                    {[
                      { state: 'PUBLIC', label: '공개', count: row.published },
                      { state: 'HIDDEN', label: '비공개', count: row.hidden },
                      { state: 'PENDING', label: '검토 대기', count: row.pending },
                      { state: '', label: '합계', count: row.total },
                    ].map(({ state, label, count }) => (
                      <Link
                        key={state}
                        to={`/admin/questions?job=${row.job}${state && `&state=${state}`}`}
                        aria-label={`${jobTitle(row.job)} ${label} ${count}개`}
                        className={`transition-colors hover:text-paper md:flex md:items-center md:justify-center md:self-stretch ${count === 0 ? emptyText : ''}`}
                      >
                        <span className="mb-1 block text-[12px] text-mute md:hidden">{label}</span>
                        {count || '–'}
                      </Link>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </>
  )
}
