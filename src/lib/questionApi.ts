import type { Tag } from '../data/questions'
import { api } from './api'
import { instantDate, type QuestionItem, type QuestionPreviewRaw, shortDate, TAG_CODE, type TagCode, tagName, toItem } from './questionMap'

/** interview-service 텍스트 면접 질문 API (응답 JSON은 snake_case). 모두 로그인 필요 (게이트웨이가 토큰을 읽어 X-User-Id를 붙인다) */
const BASE = '/api/interviews/questions'

export type QuestionPage = { items: QuestionItem[]; nextCursor: string | null; hasNext: boolean }

/** 받은 질문 목록 (최신순, 커서 방식, size 1~20) */
export async function fetchQuestions({ cursor, size = 20, tag, keyword }: { cursor?: string | null; size?: number; tag?: Tag; keyword?: string } = {}): Promise<QuestionPage> {
  const q = new URLSearchParams({ size: String(size) })
  if (cursor) q.set('cursor', cursor)
  if (tag) q.set('tag', TAG_CODE[tag])
  if (keyword) q.set('keyword', keyword)
  const r = await api<{ contents: QuestionPreviewRaw[]; next_cursor: string | null; has_next: boolean }>(`${BASE}?${q}`, { auth: true })
  return { items: r.contents.map(toItem), nextCursor: r.next_cursor, hasNext: r.has_next }
}

export type QuestionDetail = { id: string; tag: Tag; question: string; date: string }

type DetailRaw = { id: string; tag: TagCode; question: string; assigned_date: string }
const toDetail = (r: DetailRaw): QuestionDetail => ({ id: r.id, tag: tagName(r.tag), question: r.question, date: shortDate(r.assigned_date) })

/** 질문 상세 */
export const fetchQuestion = async (id: string) => toDetail(await api<DetailRaw>(`${BASE}/${id}`, { auth: true }))

/** 분류별 받은 질문 수 */
export async function fetchTagCounts() {
  const r = await api<{ total: number; counts: Partial<Record<TagCode, number>> }>(`${BASE}/tag-counts`, { auth: true })
  const counts = Object.fromEntries((Object.keys(TAG_CODE) as Tag[]).map((t) => [t, r.counts[TAG_CODE[t]] ?? 0])) as Record<Tag, number>
  return { total: r.total, counts }
}

/** 오늘 남은 질문 받기 횟수 */
export const fetchQuota = () => api<{ used: number; limit: number; remaining: number }>(`${BASE}/quota`, { auth: true })

/** 분류를 골라 새 질문 받기 (하루 한도 넘으면 409 DAILY_LIMIT_EXCEEDED) */
export const assignQuestion = async (tag: Tag) => toDetail(await api<DetailRaw>(BASE, { method: 'POST', body: { tag: TAG_CODE[tag] }, auth: true }))

/* ───────── 답변 ───────── */

/** 형광펜: 답변 원문의 [start, end) 구간(UTF-16, string.slice와 같은 단위)에 평가 한 마디를 붙인다. 좋고 나쁨은 나누지 않고 content 안에서 함께 말한다. 구간은 겹치지 않고 0~4개 */
export type Highlight = { start: number; end: number; content: string }
/** 피드백 (서버 AnswerDetail.Feedback). guide = 다음 답변에서 무엇을 어떻게 하면 좋을지 1~2줄 */
export type AnswerFeedback = { summary: string; highlights: Highlight[]; guide: string; followUps: string[] }
/** 답변 한 건 (목록 · 제출 응답 모두 피드백 포함) */
export type Answer = { id: string; answer: string; date: string; feedback?: AnswerFeedback }

type HighlightRaw = { start: number; end: number; content: string }
type AnswerDetailRaw = { id: string; answer: string; feedback: { summary: string; highlights?: HighlightRaw[] | null; guide: string; follow_ups?: string[] | null }; created_at: string }
const fromDetail = (r: AnswerDetailRaw): Answer => ({
  id: r.id,
  answer: r.answer,
  date: instantDate(r.created_at),
  feedback: {
    summary: r.feedback.summary,
    highlights: (r.feedback.highlights ?? []).map((h) => ({ start: h.start, end: h.end, content: h.content })),
    guide: r.feedback.guide,
    followUps: r.feedback.follow_ups ?? [],
  },
})

/** 이 질문의 답변 기록, 피드백 포함 (오래된 순) */
export async function fetchAnswers(questionId: string): Promise<Answer[]> {
  const r = await api<AnswerDetailRaw[]>(`${BASE}/${questionId}/answers`, { auth: true })
  return r.map(fromDetail)
}

/** 답변 제출: 서버가 피드백까지 만들어 바로 돌려준다 (AI 호출이라 몇 초 걸린다) */
export const submitAnswer = async (questionId: string, answer: string) =>
  fromDetail(await api<AnswerDetailRaw>(`${BASE}/${questionId}/answers`, { method: 'POST', body: { answer }, auth: true }))
