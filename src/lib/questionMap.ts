import type { Tag } from '../data/questions'

/** 서버 분류 코드 ↔ 화면 이름 (interview-service QuestionTag) */
export const TAG_CODE = { '기술 이해': 'CONCEPT', '문제 해결': 'PROBLEM_SOLVING', 협업: 'COLLABORATION', 'AI 활용': 'AI' } as const
export type TagCode = (typeof TAG_CODE)[Tag]

export const tagName = (code: TagCode) => (Object.keys(TAG_CODE) as Tag[]).find((t) => TAG_CODE[t] === code)!

/** '2026-11-05' → '11.05 (목)' */
export function shortDate(iso: string) {
  const [, m, d] = iso.split('-')
  const day = '일월화수목금토'[new Date(`${iso}T00:00:00`).getDay()]
  return `${m}.${d} (${day})`
}

/** 서버 시각(ISO, UTC) → 내 기기 시간 기준 '11.05 (목)' */
export function instantDate(iso: string) {
  const d = new Date(iso)
  const p = (n: number) => String(n).padStart(2, '0')
  return shortDate(`${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`)
}

/** 서버 질문 목록 한 줄 (QuestionPreview). 서버 JSON은 snake_case */
export type QuestionPreviewRaw = {
  id: string
  tag: TagCode
  question: string
  status: 'ANSWERED' | 'UNANSWERED'
  assigned_date: string
}

/** 화면에서 쓰는 질문 한 줄 */
export type QuestionItem = { id: string; tag: Tag; question: string; answered: boolean; date: string; assignedDate: string }

export const toItem = (r: QuestionPreviewRaw): QuestionItem => ({
  id: r.id,
  tag: tagName(r.tag),
  question: r.question,
  answered: r.status === 'ANSWERED',
  date: shortDate(r.assigned_date),
  assignedDate: r.assigned_date,
})

/** 질문을 문장 끝(? . ! 뒤 띄어쓰기)에서 나눈다. 화면에서 문장마다 줄을 바꿔 보여 주려고 (질문 풀 180개 기준 1~2문장) */
export const sentences = (text: string) => text.trim().split(/(?<=[?.!])\s+/)
