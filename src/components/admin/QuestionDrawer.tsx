import type { AdminQuestion } from '../../lib/adminApi'
import { dateTime } from '../../lib/useAdminData'
import { jobTitle } from '../jobs'
import { DetailDrawer, Info } from './DetailDrawer'
import { StateSelect } from './parts'

type Props = {
  question: AdminQuestion
  /** 목록에서 앞뒤 질문으로 옮긴다. 더 없으면 undefined */
  onPrev?: () => void
  onNext?: () => void
  onClose: () => void
  onChangeState: (question: AdminQuestion, state: 'PUBLIC' | 'HIDDEN') => Promise<void>
}

/** 질문 상세: 잘리지 않은 문장을 읽고 공개·비공개를 바꾼다. 목록에서 받은 값만 보여 따로 읽지 않는다.
 * 오른쪽에서 열리고, 뒤 목록과 메뉴를 그대로 누를 수 있다. 문장은 고치지 않는다. 잘못된 질문은 비공개로 바꾼다 */
export function QuestionDrawer({ question, onPrev, onNext, onClose, onChangeState }: Props) {
  return (
    <DetailDrawer name="질문" current={question.id} onPrev={onPrev} onNext={onNext} onClose={onClose}>
      <div key={question.id} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pt-2 pb-6">
        <p className="pl-1 text-[15px] leading-[1.6] font-medium break-keep text-paper">{question.question}</p>

        <dl className="mt-5 text-[13px]">
          <Info label="상태">
            <StateSelect state={question.state} label="질문 상태 바꾸기" onChange={(next) => onChangeState(question, next)} />
          </Info>
          <Info label="직무">{jobTitle(question.job)}</Info>
          <Info label="분류">{question.tag}</Info>
          <Info label="생성일">{dateTime(question.createdAt)}</Info>
        </dl>
      </div>
    </DetailDrawer>
  )
}
