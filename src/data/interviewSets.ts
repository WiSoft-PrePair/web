// 화상 면접 질문 세트 (임시). 서버 API가 생기면 바꾼다. 세트 이름은 임시.
export type InterviewSet = { setNo: number; name: string; questions: readonly string[] }

export const interviewSets: readonly InterviewSet[] = [
  {
    setNo: 1,
    name: '공통',
    questions: [
      '지원하는 직무와 관련해 본인을 간단히 소개해 주세요.',
      '가장 기억에 남는 프로젝트와 그 안에서 맡은 역할을 설명해 주세요.',
      '개발하면서 겪은 문제 하나와 해결한 과정을 말씀해 주세요.',
      '팀원과 의견이 달랐을 때 어떻게 결론을 냈나요?',
      '개발할 때 AI 도구를 어떻게 활용하고 있나요?',
    ],
  },
  {
    setNo: 2,
    name: '프로젝트',
    questions: [
      '가장 자신 있는 프로젝트 하나를 골라 어떤 서비스인지 소개해 주세요.',
      '그 프로젝트의 전체 구조를 설명해 주세요.',
      '그 구조로 설계한 이유는 무엇인가요?',
      '지금 보기에 그 프로젝트의 한계는 무엇인가요?',
      '다시 만든다면 무엇을 바꾸고 싶나요?',
    ],
  },
  {
    setNo: 3,
    name: 'AI 활용',
    questions: [
      '개발할 때 AI를 어떤 방식으로 활용하고 있나요?',
      'AI로 문제를 해결한 사례를 하나 말씀해 주세요.',
      'AI에게 맡기는 일과 직접 하는 일을 나누는 기준이 있나요?',
      '요즘 관심 있게 보는 AI 관련 이슈가 있나요?',
      'AI가 발전하면서 개발자의 역할은 어떻게 바뀔까요?',
    ],
  },
]

/** ?set 값으로 세트를 찾는다. 없거나 잘못된 값이면 1세트 */
export const findSet = (setNo: string | null) => interviewSets.find((s) => String(s.setNo) === setNo) ?? interviewSets[0]
