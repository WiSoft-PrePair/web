import { type FormEvent, useState } from 'react'
import { MAX_QUESTION_LENGTH, MAX_SET_NAME_LENGTH, type VideoSet } from '../../lib/adminApi'
import { dateTime, errorText } from '../../lib/useAdminData'
import { DetailDrawer, Info } from './DetailDrawer'
import { focusNextField, oneLine } from './fields'
import { StateSelect } from './parts'
import { QuestionFields } from './QuestionFields'
import { focusGlow, toolButton, toolButtonDark, toolButtonLight } from './styles'

type Props = {
  set: VideoSet
  onPrev?: () => void
  onNext?: () => void
  onClose: () => void
  onChangeState: (state: 'PUBLIC' | 'HIDDEN') => Promise<void>
  /** 실패하면 던진다. 이유는 저장 버튼 옆에 보인다 */
  onSave: (name: string, questions: string[]) => Promise<void>
}

/** 화상 면접 세트 상세: 이름과 질문을 바로 고친다. 질문 상세처럼 고쳤을 때만 취소·저장이 나오고, 저장하지 않고 옮기면 묻지 않고 버린다 */
export function SetDrawer({ set, onPrev, onNext, onClose, ...rest }: Props) {
  return (
    <DetailDrawer name="세트" current={set.setNo} onPrev={onPrev} onNext={onNext} onClose={onClose}>
      <Body key={JSON.stringify([set.setNo, set.name, set.questions])} set={set} {...rest} />
    </DetailDrawer>
  )
}

function Body({ set, onChangeState, onSave }: Pick<Props, 'set' | 'onChangeState' | 'onSave'>) {
  const [name, setName] = useState(set.name)
  const [texts, setTexts] = useState(set.questions)
  const [writing, setWriting] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const questions = texts.map(oneLine)
  const rewritten = questions.some((q, i) => q !== set.questions[i])
  const changed = rewritten || name.trim() !== set.name
  const valid = !!name.trim() && questions.every(Boolean)

  const reset = () => {
    setName(set.name)
    setTexts(set.questions)
    setError('')
  }
  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (saving || !changed || !valid) return
    setSaving(true)
    setError('')
    try {
      await onSave(name.trim(), questions)
    } catch (err) {
      setError(errorText(err))
    }
    setSaving(false)
  }

  return (
    <form aria-label="세트 수정" onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pt-2 pb-6">
        <label className="group mb-5 block">
          <span className="mb-2 flex items-baseline justify-between">
            <span className="pl-1 text-[13px] font-medium text-paper">세트 이름</span>
            <span aria-hidden className="invisible text-[12px] text-mute tabular-nums group-focus-within:visible">{name.length}/{MAX_SET_NAME_LENGTH}</span>
          </span>
          <input readOnly={saving} spellCheck={false} maxLength={MAX_SET_NAME_LENGTH} value={name} onKeyDown={focusNextField} onChange={(e) => { setName(e.target.value); setError('') }} className={`block w-full rounded-lg border border-[#e1e4e8] bg-card px-3 py-2 text-[13px] leading-[1.65] text-paper ${focusGlow}`} />
        </label>
        {/* 질문 다섯 개는 세트 이름과 같은 상자 하나에 번호로 줄을 맞춘다. 쓰는 줄은 번호가 진해지고, 글자 수도 그 줄 것만 보인다 */}
        <div role="group" aria-label="질문">
          <div className="mb-2 flex items-baseline justify-between">
            <span className="pl-1 text-[13px] font-medium text-paper">질문</span>
            {writing !== null && <span aria-hidden className="text-[12px] text-mute tabular-nums">{texts[writing].length}/{MAX_QUESTION_LENGTH}</span>}
          </div>
          <QuestionFields texts={texts} readOnly={saving} onChange={setTexts} onWriting={setWriting} />
        </div>
        <dl className="mt-5 text-[13px]">
          <Info label="상태"><StateSelect state={set.state} label="세트 상태 바꾸기" title={changed ? '고친 내용을 먼저 저장하거나 취소해 주세요' : undefined} disabled={changed} onChange={onChangeState} /></Info>
          <Info label="생성일">{dateTime(set.createdAt)}</Info>
        </dl>
      </div>
      {changed && (
        <div className="flex shrink-0 items-center justify-end gap-2 px-6 pt-3 pb-5">
          {error ? <p role="alert" className="mr-auto pl-1 text-[12px] text-[#c92a38]">{error}</p>
            : rewritten && set.state === 'PUBLIC' && <p className="mr-auto pl-1 text-[12px] break-keep text-mute">음성을 다시 만들어야 해서 비공개로 바뀌어요.</p>}
          <button type="button" disabled={saving} onClick={reset} className={`${toolButton} ${toolButtonLight} h-9! rounded-lg! px-4!`}>취소</button>
          <button type="submit" disabled={!valid || saving} className={`${toolButton} ${toolButtonDark} h-9! rounded-lg! px-4!`}>{saving ? '저장 중' : '저장'}</button>
        </div>
      )}
    </form>
  )
}
