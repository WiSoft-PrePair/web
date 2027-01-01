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
  createdAt: string
}

export type QuestionSort = 'recent' | 'oldest'
export type QuestionQuery = { job: JobCode | null; tag: Tag | null; state: QuestionState | null; sort: QuestionSort; keyword: string; page: number }
/** tagCounts는 분류를 뺀 나머지 조건(직무·상태·검색어)으로 센 개수 */
export type QuestionPage = { items: AdminQuestion[]; total: number; tagCounts: Record<Tag, number> }

export type JobStock = { job: JobCode; tags: Record<Tag, Record<QuestionState, number>> }

export { createQuestion, fetchAdminMembers, fetchAdminQuestions, fetchStock, generateQuestions, setQuestionsState } from './adminMock'
