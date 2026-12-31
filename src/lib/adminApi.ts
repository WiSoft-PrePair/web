import type { JobCode } from '../components/jobs'
import type { Tag } from '../data/questions'

/**
 * 관리자 화면의 데이터 통로. 화면은 이 파일만 쓴다.
 * 아직 서버 API가 없어 맨 아래에서 예시 구현(adminMock)을 내보낸다. API가 생기면 그 줄만 실제 호출로 바꾼다.
 */
export type AdminMember = { memberId: string; nickname: string; job: JobCode; createdAt: string }

export const QUESTION_PAGE_SIZE = 10
export const MAX_QUESTION_LENGTH = 300

/** AI가 만든 질문은 PENDING(검토 대기)으로 저장되고, PUBLIC(공개)만 회원에게 배정된다. 비공개 질문도 지우지 않고 HIDDEN(비공개)으로 남긴다 */
export type QuestionState = 'PENDING' | 'PUBLIC' | 'HIDDEN'

export type AdminQuestion = {
  id: string
  job: JobCode
  tag: Tag
  question: string
  state: QuestionState
  source: 'AI' | 'MANUAL'
  received: number
  answered: number
  avgScore: number | null
  createdAt: string
  updatedAt: string
}

export type SimilarQuestion = { id: string; question: string; similarity: number }
export type AdminQuestionDetail = AdminQuestion & { similar: SimilarQuestion[] }

export type QuestionSort = 'recent' | 'oldest'
export type QuestionQuery = { job: JobCode | null; tag: Tag | null; state: QuestionState | null; sort: QuestionSort; keyword: string; page: number }
/** tagCounts는 분류를 뺀 나머지 조건(직무·상태·검색어)으로 센 개수 */
export type QuestionPage = { items: AdminQuestion[]; total: number; tagCounts: Record<Tag, number> }

export type JobStock = { job: JobCode; tags: Record<Tag, Record<QuestionState, number>> }

export type RunStep = 'WAITING' | 'GENERATING' | 'COMPARING' | 'DONE' | 'FAILED'
/** 직무를 여러 개 고르면 차례로 만든다. 차례를 기다리는 기록은 WAITING */
export type RunStatus = 'WAITING' | 'RUNNING' | 'DONE' | 'PARTIAL' | 'FAILED'
export type RunTag = { tag: Tag; step: RunStep; generated: number; duplicated: number; saved: number }
export type RunSummary = {
  id: string
  /** 한 번에 함께 시작한 기록끼리 같은 값 */
  batchId: string
  job: JobCode
  countPerTag: number
  status: RunStatus
  tags: RunTag[]
  startedAt: string
  finishedAt: string | null
  /** 아직 검토하지 않은 질문 수 */
  pending: number
  /** 지금 공개 중인 질문 수. 나중에 비공개로 바꾸면 줄고 hidden이 는다 */
  published: number
  /** 검토하면서 또는 공개한 뒤에 비공개로 바꾼 질문 수 */
  hidden: number
}
/** 저장된 질문은 questionId와 지금 상태, 겹쳐서 빠진 질문은 가장 비슷한 기존 질문(closest)을 함께 준다 */
export type RunItem = { tag: Tag; question: string; questionId: string | null; state: QuestionState | null; closest: SimilarQuestion | null }
export type RunDetail = RunSummary & { items: RunItem[] }

export const isActive = (run: RunSummary) => run.status === 'WAITING' || run.status === 'RUNNING'
/** 가장 최근에 시작한 묶음. 직무마다 기록이 하나씩 있다 */
export const latestBatch = (runs: RunSummary[]) => runs.filter((r) => r.batchId === runs[0]?.batchId)

/* ───────── 화상 면접 질문 세트 ───────── */

export const VIDEO_SET_SIZE = 5
export const MAX_SET_NAME_LENGTH = 20
/** 추가하면 비공개로 두고, 공개해야 회원이 고를 수 있다. 질문을 고치면 음성을 다시 만들어야 해서 비공개로 바뀐다. 서버를 만들 때 지난 면접에는 그때의 질문 문장을 함께 저장해야 한다: 지금은 순서 번호로만 찾는다 */
export type VideoSet = { setNo: number; name: string; state: 'PUBLIC' | 'HIDDEN'; createdAt: string; questions: string[] }

export { createQuestion, createVideoSet, fetchAdminMembers, fetchAdminQuestion, fetchAdminQuestions, fetchRun, fetchRuns, fetchStock, fetchVideoSets, setQuestionsState, setVideoSetState, startRuns, updateQuestion, updateVideoSet } from './adminMock'
