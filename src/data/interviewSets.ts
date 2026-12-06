// 화상 면접 질문 세트 목록. 질문은 면접 시작 API가 준다. 세트 이름은 임시.
export type InterviewSet = { setNo: number; name: string }

export const interviewSets: readonly InterviewSet[] = [
  { setNo: 1, name: '공통' },
  { setNo: 2, name: '프로젝트' },
  { setNo: 3, name: 'AI 활용' },
]

/** ?set 값으로 세트를 찾는다. 없거나 잘못된 값이면 1세트 */
export const findSet = (setNo: string | null) => interviewSets.find((s) => String(s.setNo) === setNo) ?? interviewSets[0]
