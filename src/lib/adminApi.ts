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

/* ───────── 화상 면접 질문 세트 ───────── */

export const VIDEO_SET_SIZE = 5
export const MAX_SET_NAME_LENGTH = 20
/** 추가하면 비공개로 두고, 공개해야 회원이 고를 수 있다. 질문을 고치면 음성을 다시 만들어야 해서 비공개로 바뀐다. 서버를 만들 때 지난 면접에는 그때의 질문 문장을 함께 저장해야 한다: 지금은 순서 번호로만 찾는다 */
export type VideoSet = { setNo: number; name: string; state: 'PUBLIC' | 'HIDDEN'; createdAt: string; questions: string[] }

export { createQuestion, createVideoSet, fetchAdminMembers, fetchAdminQuestions, fetchStock, fetchVideoSets, generateQuestions, setQuestionsState, setVideoSetState, updateVideoSet } from './adminMock'
