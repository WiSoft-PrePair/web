import { motion } from 'motion/react'
import { useState } from 'react'
import { type AdminQuestionDetail, fetchAdminQuestion, MAX_QUESTION_LENGTH, updateQuestion } from '../../lib/adminApi'
import { dateTime, errorText, useAdminData } from '../../lib/useAdminData'
import { jobTitle } from '../jobs'
import { DetailDrawer, Info } from './DetailDrawer'
import { LoadError, StateSelect } from './parts'
import { focusGlow, toolButton, toolButtonDark, toolButtonLight } from './styles'

const light = `${toolButton} ${toolButtonLight}`
const dark = `${toolButton} ${toolButtonDark}`
const footerSize = 'h-9! rounded-lg! px-4!'

type Props = {
  id: string
  version: string
  onMove: (id: string) => void
  /** 목록에서 앞뒤 질문으로 옮긴다. 더 없으면 undefined */
  onPrev?: () => void
  onNext?: () => void
  onClose: () => void
  onSaved: () => void
  onChangeState: (question: AdminQuestionDetail, state: 'PUBLIC' | 'HIDDEN') => Promise<void>
}

/** 질문 상세: 문장 수정, 공개·비공개 전환, 비슷한 질문 확인. 질문 관리와 생성 상세가 함께 쓰고, 오른쪽에서 열린다.
 * 뒤 목록과 메뉴를 그대로 누를 수 있고, 저장하지 않고 옮기면 고친 내용은 묻지 않고 버린다 */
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

function Body({ question, onMove, onSaved, onChangeState }: Props & { question: AdminQuestionDetail }) {
  const [text, setText] = useState(question.question)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const changed = text.trim() !== question.question

  const save = async () => {
    setSaving(true)
    setError('')
    try {
      await updateQuestion(question.id, text.trim())
      onSaved()
    } catch (err) {
      setError(errorText(err))
    }
    setSaving(false)
  }

  const { state, received, answered, avgScore, similar } = question
  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pt-2 pb-6">
        <div className="mb-2 flex items-baseline justify-between">
          <label htmlFor="question-text" className="pl-1 text-[13px] font-medium text-paper">질문</label>
          <span className="text-[12px] text-mute tabular-nums">{text.length}/{MAX_QUESTION_LENGTH}</span>
        </div>
        <textarea
          id="question-text"
          rows={4}
          maxLength={MAX_QUESTION_LENGTH}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className={`block w-full resize-none rounded-lg border border-[#e1e4e8] bg-card px-3 py-2.5 text-[13px] leading-[1.65] text-paper [field-sizing:content] min-h-[114px] ${focusGlow}`}
        />
        {changed && received > 0 && <p className="mt-2 text-[12px] text-mute">이미 질문을 받은 회원에게는 수정 전 문장이 보여요.</p>}
        {error && <p role="alert" className="mt-2 text-[13px] text-[#c92a38]">{error}</p>}

        <dl className="mt-5 text-[13px]">
          <Info label="상태">
            {/* 고치던 문장이 있으면 먼저 저장하거나 취소하게 한다. 상태를 바꾸고 다음 질문으로 넘어가면 고친 글이 사라진다 */}
            <StateSelect state={state} label="질문 상태 바꾸기" title={changed ? '고친 문장을 먼저 저장하거나 취소해 주세요' : undefined} disabled={changed} onChange={(next) => onChangeState(question, next)} />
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

      {changed && (
        <div className="flex shrink-0 justify-end gap-2 px-6 pt-3 pb-5">
          <button type="button" disabled={saving} onClick={() => { setText(question.question); setError('') }} className={`${light} ${footerSize}`}>취소</button>
          <button type="button" disabled={!text.trim() || saving} onClick={() => void save()} className={`${dark} ${footerSize}`}>{saving ? '저장 중' : '저장'}</button>
        </div>
      )}
    </>
  )
}
