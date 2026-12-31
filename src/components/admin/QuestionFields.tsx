import { MAX_QUESTION_LENGTH } from '../../lib/adminApi'
import { focusNextField } from './fields'

/** 세트의 질문 다섯 개를 한 상자에 번호로 줄을 맞춰 쓴다. 쓰는 줄은 번호가 진해진다. 추가 카드와 세트 상세가 함께 쓴다 */
export function QuestionFields({ texts, readOnly, placeholder, counter = false, onChange, onWriting, className = '' }: {
  texts: string[]
  readOnly: boolean
  /** 첫 줄에만 보인다 */
  placeholder?: string
  /** 쓰는 줄의 오른쪽에 글자 수를 보인다 */
  counter?: boolean
  onChange: (texts: string[]) => void
  /** 쓰고 있는 줄. 떠나면 null */
  onWriting?: (index: number | null) => void
  className?: string
}) {
  return (
    <div className={`rounded-lg border border-[#e1e4e8] bg-card py-1 text-[13px] leading-[1.65] transition-[border-color,box-shadow] duration-150 focus-within:border-[#aab2bd] focus-within:ring-[3px] focus-within:ring-[#343a43]/8 ${className}`}>
      {texts.map((text, i) => (
        <label key={i} className="group flex cursor-text gap-2 px-3 py-1.5">
          <span aria-hidden className="w-3.5 shrink-0 text-[#8b95a1] tabular-nums transition-colors group-focus-within:text-paper">{i + 1}.</span>
          <textarea
            aria-label={`질문 ${i + 1}`}
            readOnly={readOnly}
            placeholder={i === 0 ? placeholder : undefined}
            rows={1}
            spellCheck={false}
            maxLength={MAX_QUESTION_LENGTH}
            value={text}
            onFocus={() => onWriting?.(i)}
            onBlur={() => onWriting?.(null)}
            onKeyDown={focusNextField}
            onChange={(e) => onChange(texts.map((t, at) => (at === i ? e.target.value : t)))}
            className="block min-w-0 flex-1 resize-none bg-transparent p-0 text-paper outline-none [field-sizing:content] placeholder:text-[#8b95a1]"
          />
          {counter && <span aria-hidden className="ml-2 hidden text-[12px] text-mute tabular-nums group-focus-within:block">{text.length}/{MAX_QUESTION_LENGTH}</span>}
        </label>
      ))}
    </div>
  )
}
