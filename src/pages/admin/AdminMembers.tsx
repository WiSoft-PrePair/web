import { useState } from 'react'
import { ColumnSelect, LoadError, LoadingCard, Notice, PageHead, Pager } from '../../components/admin/parts'
import { card, dottedLine, tableHead, tableRow } from '../../components/admin/styles'
import { JOBS, jobTitle } from '../../components/jobs'
import { fetchAdminMembers } from '../../lib/adminApi'
import { dateTime, useAdminData } from '../../lib/useAdminData'

const PAGE_SIZE = 10

export default function AdminMembers() {
  const [page, setPage] = useState(1)
  // 아래 목록에만 적용한다. 위 카드는 늘 전체 회원을 보인다
  const [job, setJob] = useState('')
  const [oldest, setOldest] = useState(false)
  const { data, error, reload } = useAdminData('members:0', fetchAdminMembers)

  const members = (data ?? []).map((member) => ({
    ...member,
    date: dateTime(member.createdAt).split(' ')[0],
  }))
  const jobs = JOBS.map(({ code, title }) => ({
    code,
    title,
    count: members.filter((member) => member.job === code).length,
  }))
  const listed = members
    .filter((member) => !job || member.job === job)
    .sort((a, b) => (Date.parse(b.createdAt) - Date.parse(a.createdAt)) * (oldest ? -1 : 1))
  const maxJob = Math.max(1, ...jobs.map((job) => job.count))

  const today = new Date()
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(today)
    date.setDate(today.getDate() - 6 + i)
    const count = members.filter((member) => new Date(member.createdAt).toDateString() === date.toDateString()).length
    return { label: `${date.getMonth() + 1}.${String(date.getDate()).padStart(2, '0')}`, count }
  })
  const weeklyTotal = days.reduce((sum, day) => sum + day.count, 0)
  const maxDay = Math.max(1, ...days.map((day) => day.count))
  const points = days.map((day, i) => ({ ...day, x: i * 100 / (days.length - 1), y: 100 - day.count / maxDay * 100 }))

  const line = points.map(({ x, y }) => `${x},${y}`).join(' ')

  return (
    <>
      <PageHead title="회원 현황" />
      {error && !data && <div className={card}><LoadError text={error} onRetry={() => void reload()} /></div>}
      {!error && !data && <LoadingCard />}
      {data && (
        <div className="space-y-6">
          <div className="grid gap-5 xl:grid-cols-2">
            <section className={`${card} px-4 py-5 sm:px-6`}>
              <div className="flex items-center gap-3">
                <h2 className="text-[16px] font-medium text-paper">직무별 회원 수</h2>
                <span aria-hidden className={dottedLine} />
                <span className="text-[13px] text-soft">전체 {members.length}명</span>
              </div>
              <ul className="mt-4">
                {jobs.map(({ code, title, count }) => (
                  <li key={code} className="group grid h-9 cursor-default grid-cols-[108px_1fr_40px] items-center gap-3 text-[13px] text-soft sm:grid-cols-[128px_1fr_48px] sm:text-[13px]">
                    <span>{title}</span>
                    <span className="h-2 rounded-full bg-[#f1f3f6]">
                      <span className="block h-full rounded-full bg-toss transition-colors group-hover:bg-[#2673e6]" style={{ width: `${count / maxJob * 100}%` }} />
                    </span>
                    <span className="text-right font-medium text-soft tabular-nums">{count}명</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className={`${card} flex min-w-0 flex-col px-4 py-5 sm:px-6`}>
              <div className="flex items-center gap-3">
                <h2 className="text-[16px] font-medium text-paper">가입자 추이</h2>
                <span aria-hidden className={dottedLine} />
                <span className="text-[13px] text-soft tabular-nums">최근 7일 · {weeklyTotal}명</span>
              </div>
              <div className="relative mx-[7.142857%] mt-12 mb-10 min-h-[144px] flex-1">
                <div aria-hidden className="absolute inset-0 flex flex-col justify-between">
                  {[0, 1, 2, 3, 4].map((tick) => <span key={tick} className="border-b border-dashed border-[#e9edf2] last:border-solid" />)}
                </div>
                <svg aria-hidden className="absolute inset-0 size-full overflow-visible text-toss" viewBox="0 0 100 100" preserveAspectRatio="none">
                  <defs>
                    <linearGradient id="signup-fill" x1="0" y1="0" x2="0" y2="1" gradientUnits="objectBoundingBox">
                      <stop stopColor="currentColor" stopOpacity="0.13" />
                      <stop offset="1" stopColor="currentColor" stopOpacity="0.01" />
                    </linearGradient>
                  </defs>
                  <polygon points={`0,100 ${line} 100,100`} fill="url(#signup-fill)" />
                  <polyline points={line} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                </svg>
                <ul className="absolute inset-y-0 -inset-x-[8.333333%] grid grid-cols-7">
                  {points.map(({ label, count, y }) => (
                    <li key={label} className="group relative cursor-default text-center tabular-nums">
                      <span className="absolute top-full left-0 w-full pt-3 text-[12px] text-mute transition-colors group-hover:text-soft">{label}</span>
                      <span className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2" style={{ top: `${y}%` }}>
                        <span className="block size-2.5 rounded-full border-2 border-toss bg-card transition-transform group-hover:scale-125 motion-reduce:transition-none" />
                        <span className="absolute bottom-full left-1/2 mb-1.5 -translate-x-1/2 py-0.5 text-[13px] font-medium text-soft transition-colors group-hover:text-soft">
                          {count}<span className="sr-only">명</span>
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          </div>

          <section aria-label="회원 목록" className={`${card} w-full overflow-hidden`}>
            {members.length === 0 ? <Notice text="가입한 회원이 없어요." /> : (
              <table className="w-full table-fixed text-left">
                <thead>
                  <tr className={tableHead}>
                    <th scope="col" className="w-[28%] pl-4 font-medium sm:w-[172px] sm:pl-6">닉네임</th>
                    <th scope="col" className="font-medium">
                      <ColumnSelect label="희망 직무" value={job} onChange={(value) => { setJob(value); setPage(1) }}
                        options={[{ value: '', label: '전체 직무', count: members.length }, ...jobs.map(({ code, title, count }) => ({ value: code, label: title, count }))]}
                      />
                    </th>
                    <th scope="col" className="w-[106px] text-center font-medium">
                      <ColumnSelect label="가입일" value={oldest ? 'oldest' : ''} onChange={(value) => { setOldest(value === 'oldest'); setPage(1) }}
                        options={[{ value: '', label: '최신순' }, { value: 'oldest', label: '오래된순' }]}
                        centered
                      />
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {listed.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((member) => (
                    <tr key={member.memberId} className={`h-[52px] ${tableRow}`}>
                      <td className="break-all pr-2 pl-4 sm:pl-6">{member.nickname}</td>
                      <td className="break-keep pr-2">{jobTitle(member.job)}</td>
                      <td className="text-center tabular-nums"><time dateTime={member.createdAt}>{member.date}</time></td>
                    </tr>
                  ))}
                  {listed.length === 0 && <tr><td colSpan={3} className="h-56 text-center text-[13px] text-mute">이 직무의 회원이 없어요.</td></tr>}
                </tbody>
              </table>
            )}
          </section>
          <Pager compact page={page} pages={Math.ceil(listed.length / PAGE_SIZE)} onPage={setPage} />
        </div>
      )}
    </>
  )
}
