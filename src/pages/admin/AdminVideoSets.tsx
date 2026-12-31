import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useState } from 'react'
import { LoadError, LoadingCard, PageHead, StateSelect } from '../../components/admin/parts'
import { SetDrawer } from '../../components/admin/SetDrawer'
import { AddSetCard } from '../../components/admin/sheets'
import { card, tableHead, tableRow } from '../../components/admin/styles'
import { fetchVideoSets, setVideoSetState, updateVideoSet, type VideoSet } from '../../lib/adminApi'
import { dateTime, errorText, useAdmin, useAdminData } from '../../lib/useAdminData'

// 세트 → 첫 질문 → 상태·생성일. 상태와 생성일은 질문 관리의 표와 같은 자리에 둔다. 좁은 화면은 세트와 상태만 둔다
const COLUMNS = 'grid grid-cols-[minmax(0,1fr)_68px] items-center gap-x-3 px-4 @3xl:grid-cols-[132px_minmax(0,1fr)_80px_72px] @3xl:gap-x-5 @3xl:pr-4 @3xl:pl-6'

/** 화상 면접 질문 세트: 위에서 추가하고, 아래에서 한 줄을 눌러 오른쪽 상세에서 보고 고친다. 최근에 만든 세트가 위에 온다 */
export default function AdminVideoSets() {
  const { notify } = useAdmin()
  const { data, error, reload } = useAdminData('video-sets:0', fetchVideoSets)
  const [openNo, setOpenNo] = useState<number | null>(null)
  const close = useCallback(() => setOpenNo(null), [])
  const index = data?.findIndex((set) => set.setNo === openNo) ?? -1
  const open = data?.[index]
  const step = (by: 1 | -1) => {
    const next = data?.[index + by]
    return next && (() => setOpenNo(next.setNo))
  }

  const change = async (setNo: number, state: 'PUBLIC' | 'HIDDEN') => {
    try {
      await setVideoSetState(setNo, state)
      await reload()
      notify(state === 'PUBLIC' ? '세트를 공개했어요' : '세트를 비공개로 바꿨어요')
    } catch (err) {
      notify(`${state === 'PUBLIC' ? '공개하지' : '비공개로 바꾸지'} 못했어요. ${errorText(err)}`)
    }
  }

  const save = async (set: VideoSet, name: string, questions: string[]) => {
    await updateVideoSet(set.setNo, name, questions)
    await reload()
    notify(set.state === 'PUBLIC' && questions.some((q, i) => q !== set.questions[i]) ? '세트를 수정하고 비공개로 바꿨어요' : '세트를 수정했어요')
  }

  return (
    <>
      <PageHead title="세트 관리" />
      <AddSetCard onAdded={async () => { await reload(); notify('세트를 추가했어요. 상태를 누르면 공개할 수 있어요') }} className={`${card} mb-8`} />
      <h2 className="mb-3 pl-1 text-[16px] font-medium text-paper">세트 목록</h2>
      {error && !data && <div className={card}><LoadError text={error} onRetry={() => void reload()} /></div>}
      {!error && !data && <LoadingCard rows={3} />}
      {data && (
        <section aria-label="세트 목록" className={`${card} @container overflow-hidden`}>
          <div aria-hidden className={`${tableHead} ${COLUMNS}`}>
            <span>세트</span>
            <span className="hidden @3xl:block">질문</span>
            <span className="text-center">상태</span>
            <span className="hidden text-center @3xl:block">생성일</span>
          </div>
          <ul>
            {/* 처음 들어올 때는 움직이지 않고, 새로 추가한 세트만 맨 위에서 자리를 벌리며 나타난다 */}
            <AnimatePresence initial={false}>
              {data.map((set) => {
                const opened = set.setNo === openNo
                return (
                  <motion.li key={set.setNo} initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} transition={{ height: { duration: 0.4, ease: [0.22, 1, 0.36, 1] }, opacity: { duration: 0.3, delay: 0.1 } }} className={`overflow-hidden ${tableRow}`}>
                    <div className={`relative h-[52px] ${opened ? 'bg-[#f5f6f8]' : ''} ${COLUMNS}`}>
                      {/* 줄 어디를 눌러도 상세가 열리게 버튼을 줄 전체에 덮고, 상태만 그 위에 올린다 */}
                      <button type="button" aria-current={opened || undefined} onClick={() => setOpenNo(set.setNo)} className="peer min-w-0 text-left transition-colors before:absolute before:inset-0 hover:text-paper">
                        <span className="block truncate">{set.name}</span>
                      </button>
                      <span className="hidden truncate transition-colors peer-hover:text-paper @3xl:block">{set.questions[0]}</span>
                      <StateSelect state={set.state} label={`${set.name} 세트 상태 바꾸기`} onChange={(state) => change(set.setNo, state)} />
                      <time dateTime={set.createdAt} className="hidden text-center tabular-nums @3xl:block">{dateTime(set.createdAt).split(' ')[0]}</time>
                    </div>
                  </motion.li>
                )
              })}
            </AnimatePresence>
          </ul>
        </section>
      )}
      <AnimatePresence>
        {open && <SetDrawer set={open} onPrev={step(-1)} onNext={step(1)} onClose={close} onChangeState={(state) => change(open.setNo, state)} onSave={(name, questions) => save(open, name, questions)} />}
      </AnimatePresence>
    </>
  )
}
