export type ReportAnswerStatus = 'DONE' | 'FAILED' | null

// 이전 서버 응답에 status 필드가 없을 때만 스크립트 유무로 판단한다.
export function reportAnswerStatus(answer: { status?: ReportAnswerStatus; transcript: string | null }): ReportAnswerStatus {
  if (answer.status !== undefined) return answer.status
  return answer.transcript == null ? null : 'DONE'
}

export function selectReportAnswer(answers: { status: ReportAnswerStatus }[], saved: number) {
  if (Number.isInteger(saved) && answers[saved]?.status === 'DONE') return saved
  return answers.findIndex(answer => answer.status === 'DONE')
}
