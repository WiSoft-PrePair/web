import { motion } from 'motion/react'
import { type AdminQuestionDetail, fetchAdminQuestion } from '../../lib/adminApi'
import { dateTime, useAdminData } from '../../lib/useAdminData'
import { jobTitle } from '../jobs'
import { DetailDrawer, Info } from './DetailDrawer'
import { LoadError, StateSelect } from './parts'

type Props = {
  id: string
  version: string
  onMove: (id: string) => void
  /** 목록에서 앞뒤 질문으로 옮긴다. 더 없으면 undefined */
  onPrev?: () => void
  onNext?: () => void
  onClose: () => void
  onChangeState: (question: AdminQuestionDetail, state: 'PUBLIC' | 'HIDDEN') => Promise<void>
}

/** 질문 상세: 공개·비공개 전환, 비슷한 질문 확인. 오른쪽에서 열리고, 뒤 목록과 메뉴를 그대로 누를 수 있다.
 * 문장은 고치지 않는다. 잘못된 질문은 비공개로 바꾼다 */
export function QuestionDrawer(props: Props) {
  const { id, version, onPrev, onNext, onClose } = props
  const { data, error, reload } = useAdminData(`${id}:${version}`, () => fetchAdminQuestion(id))

  // 다음 질문을 읽는 동안 이전 내용을 그대로 두어 깜빡이지 않게 한다. 그동안은 누르지 못한다
  const waiting = data?.id !== id
  return (
    <DetailDrawer name="질문" current={id} onPrev={onPrev} onNext={onNext} onClose={onClose}>
      {error && waiting && <LoadError text={error} onRetry={() => void reload()} />}
      {data && !(error && waiting) && (
        <motion.div inert={waiting} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }} className="flex min-h-0 flex-1 flex-col">
          <Body key={`${data.id}:${data.updatedAt}`} question={data} {...props} />
        </motion.div>
      )}
    </DetailDrawer>
  )
}

function Body({ question, onMove, onChangeState }: Props & { question: AdminQuestionDetail }) {
  const { state, received, answered, avgScore, similar } = question
  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pt-2 pb-6">
      <p className="pl-1 text-[15px] leading-[1.6] font-medium break-keep text-paper">{question.question}</p>

      <dl className="mt-5 text-[13px]">
        <Info label="상태">
          <StateSelect state={state} label="질문 상태 바꾸기" onChange={(next) => onChangeState(question, next)} />
        </Info>
        <Info label="직무">{jobTitle(question.job)}</Info>
        <Info label="분류">{question.tag}</Info>
        <Info label="생성일">{dateTime(question.createdAt)}</Info>
        {/* 아직 아무도 받지 않은 질문은 셀 것이 없어 보이지 않는다 */}
        {received > 0 && <Info label="답변">{received}명 중 {answered}명</Info>}
        {avgScore !== null && <Info label="평균 점수">{avgScore}점</Info>}
      </dl>

      {similar.length > 0 && (
        <section className="mt-5 border-t border-[#e9edf2] pt-5">
          <h3 className="mb-1 pl-1 text-[13px] font-medium text-paper">비슷한 질문 <span className="font-normal text-mute tabular-nums">({similar.length})</span></h3>
          <ul>
            {similar.map((s) => (
              <li key={s.id}>
                <button type="button" onClick={() => onMove(s.id)} className="flex w-full gap-2 py-1.5 pl-1 text-left text-[13px] leading-[1.6] text-soft hover:text-paper">
                  {/* 점은 첫 줄 글자의 가운데 높이에 둔다 */}
                  <span aria-hidden className="mt-[9px] size-[3px] shrink-0 rounded-full bg-[#8b95a1]" />
                  <span>
                    {s.question}
                    <span className="mt-0.5 block text-[11px] text-mute tabular-nums">유사도 {Math.round(s.similarity * 100)}%</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
