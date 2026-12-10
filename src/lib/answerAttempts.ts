import type { Answer } from './questionApi'

export const PENDING_ATTEMPT = '__pending_attempt__'
export type AnswerAttemptsState = { attempts: Answer[]; selectedId: string | null; pending: string | null }
type Action = { type: 'select'; id: string } | { type: 'submit'; text: string } | { type: 'complete'; answer: Answer } | { type: 'fail' }

export function createAnswerAttempts(attempts: Answer[]): AnswerAttemptsState {
  return { attempts, selectedId: attempts.at(-1)?.id ?? null, pending: null }
}

export function answerAttemptsReducer(state: AnswerAttemptsState, action: Action): AnswerAttemptsState {
  switch (action.type) {
    case 'select':
      return state.attempts.some(answer => answer.id === action.id) || (action.id === PENDING_ATTEMPT && state.pending !== null)
        ? { ...state, selectedId: action.id } : state
    case 'submit':
      return state.pending !== null ? state : { ...state, selectedId: PENDING_ATTEMPT, pending: action.text }
    case 'complete':
      return { attempts: [...state.attempts, action.answer], pending: null, selectedId: state.selectedId === PENDING_ATTEMPT ? action.answer.id : state.selectedId }
    case 'fail':
      return { ...state, pending: null, selectedId: state.selectedId === PENDING_ATTEMPT ? state.attempts.at(-1)?.id ?? null : state.selectedId }
  }
}
