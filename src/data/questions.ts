/**
 * 질문 분류 (interview-service QuestionTag와 대응): 기술 이해(CONCEPT, 개념과 언제·왜) / 문제 해결(PROBLEM_SOLVING, 상황에서 무엇을 하겠는지·왜) / 협업(COLLABORATION, 조율·피드백) / AI 활용(AI, 활용·검증·AI로 학습).
 * 질문당 하나.
 */
export const TAGS = ['기술 이해', '문제 해결', '협업', 'AI 활용'] as const
export type Tag = (typeof TAGS)[number]
