import { JOBS, type JobCode } from '../components/jobs'
import { type Tag, TAGS } from '../data/questions'
import { api } from './api'
import { TAG_CODE, type TagCode, tagName } from './questionMap'

/**
 * 관리자 화면의 데이터 통로. 화면은 이 파일만 쓴다.
 * 질문은 interview-service 관리자 API를 부르고, 회원 현황은 아직 API가 없어 예시 데이터(adminMock)를 쓴다.
 * 관리자 키는 개발 서버(vite.config)가 붙인다. 브라우저 코드에는 키를 두지 않는다.
 */
export type AdminMember = { memberId: string; nickname: string; job: JobCode; createdAt: string }

export const QUESTION_PAGE_SIZE = 10
export const MAX_QUESTION_LENGTH = 300
export const MAX_KEYWORD_LENGTH = 50

/** AI가 만든 질문은 PENDING(검토 대기)으로 저장되고, PUBLIC(공개)만 회원에게 배정된다. 비공개 질문도 지우지 않고 HIDDEN(비공개)으로 남긴다 */
export type QuestionState = 'PENDING' | 'PUBLIC' | 'HIDDEN'

export type AdminQuestion = {
  id: string
  job: JobCode
  tag: Tag
  question: string
  state: QuestionState
  createdAt: string
}

export type QuestionSort = 'recent' | 'oldest'
export type QuestionQuery = { job: JobCode | null; tag: Tag | null; state: QuestionState | null; sort: QuestionSort; keyword: string; page: number }
/** tagCounts는 분류를 뺀 나머지 조건(직무·상태·검색어)으로 센 개수 */
export type QuestionPage = { items: AdminQuestion[]; total: number; tagCounts: Record<Tag, number> }

export type JobStock = { job: JobCode; tags: Record<Tag, Record<QuestionState, number>> }

export { fetchAdminMembers } from './adminMock'

/* ───────── 질문 (interview-service, JSON은 snake_case) ───────── */

const POOL = '/api/interviews/admin/question-pool'

type PoolQuestionRaw = { id: string; job: JobCode; tag: TagCode; question: string; status: QuestionState; created_at: string }
type QuestionCountRaw = { job: JobCode; tag: TagCode; status: QuestionState; count: number }

/** 목록과 분류별 개수는 API가 나뉘어 있어 같은 조건으로 함께 읽는다 */
export async function fetchAdminQuestions({ job, tag, state, sort, keyword, page }: QuestionQuery): Promise<QuestionPage> {
  const filter = new URLSearchParams()
  if (job) filter.set('job', job)
  if (state) filter.set('status', state)
  if (keyword) filter.set('keyword', keyword)

  const list = new URLSearchParams(filter)
  if (tag) list.set('tag', TAG_CODE[tag])
  list.set('page', String(page))
  list.set('size', String(QUESTION_PAGE_SIZE))
  list.set('direction', sort === 'oldest' ? 'ASC' : 'DESC')

  const [questions, tags] = await Promise.all([
    api<{ contents: PoolQuestionRaw[]; total: number }>(`${POOL}?${list}`),
    api<{ counts: Record<TagCode, number> }>(`${POOL}/tag-counts?${filter}`),
  ])
  return {
    items: questions.contents.map((q) => ({ id: q.id, job: q.job, tag: tagName(q.tag), question: q.question, state: q.status, createdAt: q.created_at })),
    total: questions.total,
    tagCounts: Object.fromEntries(TAGS.map((t) => [t, tags.counts[TAG_CODE[t]]])) as Record<Tag, number>,
  }
}

/** 서버는 질문이 있는 조합만 준다. 화면에 보이는 직무마다 없는 조합을 0으로 채운다 */
export async function fetchStock(): Promise<JobStock[]> {
  const rows = await api<QuestionCountRaw[]>(`${POOL}/counts`)
  const count = (job: JobCode, tag: Tag, state: QuestionState) =>
    rows.find((r) => r.job === job && r.tag === TAG_CODE[tag] && r.status === state)?.count ?? 0
  return JOBS.map(({ code }) => ({
    job: code,
    tags: Object.fromEntries(TAGS.map((t) => [t, { PENDING: count(code, t, 'PENDING'), PUBLIC: count(code, t, 'PUBLIC'), HIDDEN: count(code, t, 'HIDDEN') }])) as JobStock['tags'],
  }))
}

export const setQuestionsState = (ids: string[], state: QuestionState) =>
  api<void>(`${POOL}/status`, { method: 'PATCH', body: { ids, status: state } })

/** 직접 추가한 질문은 바로 공개된다 */
export const createQuestion = (job: JobCode, tag: Tag, question: string) =>
  api<void>(`${POOL}/questions`, { method: 'POST', body: { job, tag: TAG_CODE[tag], question } })

/** 서버는 시작만 알리고 뒤에서 만든다. 만드는 동안 다시 부르면 거절한다 */
export const generateQuestions = (jobs: JobCode[], tags: Tag[], countPerTag: number) =>
  api<void>(POOL, { method: 'POST', body: { jobs, tags: tags.map((t) => TAG_CODE[t]), count_per_tag: countPerTag } })
