import { useSyncExternalStore } from 'react'
import type { JobCode } from '../components/jobs'
import { createSseParser } from './sse'

/**
 * member-service API 연동.
 * 개발: vite 프록시가 /api 를 게이트웨이(7100)로 넘긴다. 배포: VITE_API_URL(게이트웨이 주소)을 앞에 붙인다.
 * 응답은 { statusCode, data, message } / 실패는 { statusCode, error: { code, message } }.
 * interview-service는 응답 { data, message } / 실패 { code, message, details? } 라서 실패는 두 형식을 모두 읽는다.
 */
const BASE = import.meta.env.VITE_API_URL ?? ''

/** provider: 어떻게 로그인했는지 (카카오 가입자는 비밀번호를 모르므로 비밀번호 변경을 숨긴다) */
export type Member = {
  memberId: string
  email?: string
  nickname?: string
  job?: string
  provider?: 'email' | 'kakao'
}
type Session = { accessToken: string; refreshToken: string; member: Member }

// ── 세션: 로그인 상태 유지면 localStorage, 아니면 sessionStorage(브라우저를 닫으면 로그아웃). 바뀌면 구독 중인 화면(헤더 등)을 다시 그린다 ──
const KEY = 'prepair.session'
const KEEP_KEY = 'prepair.keep'
const EMAIL_KEY = 'prepair.savedEmail'
const listeners = new Set<() => void>()
let cached: Session | null | undefined

function read(): Session | null {
  if (cached !== undefined) return cached
  try {
    cached = JSON.parse(localStorage.getItem(KEY) ?? sessionStorage.getItem(KEY) ?? 'null') as Session | null
  } catch {
    cached = null
  }
  return cached
}
function write(next: Session | null) {
  cached = next
  try {
    const [keep, other] = getKeepLogin() ? [localStorage, sessionStorage] : [sessionStorage, localStorage]
    if (next) keep.setItem(KEY, JSON.stringify(next))
    else keep.removeItem(KEY)
    other.removeItem(KEY)
  } catch {
    // 저장이 막힌 브라우저(사생활 보호 모드 등)에서는 이번 탭 동안만 유지
  }
  listeners.forEach((l) => l())
}

/** 로그인 상태 유지 설정 (값이 없으면 켜짐: 예전 동작과 같다). 카카오는 리디렉트 뒤에도 이 설정을 따른다 */
export function getKeepLogin(): boolean {
  try {
    return localStorage.getItem(KEEP_KEY) !== '0'
  } catch {
    return true
  }
}
export function setKeepLogin(keep: boolean) {
  try {
    localStorage.setItem(KEEP_KEY, keep ? '1' : '0')
  } catch {
    // 저장이 막힌 브라우저에서는 기본값(켜짐)으로 동작
  }
}

/** 아이디(이메일) 저장. 비밀번호는 저장하지 않는다 */
export function getSavedEmail(): string {
  try {
    return localStorage.getItem(EMAIL_KEY) ?? ''
  } catch {
    return ''
  }
}
export function setSavedEmail(email: string | null) {
  try {
    if (email) localStorage.setItem(EMAIL_KEY, email)
    else localStorage.removeItem(EMAIL_KEY)
  } catch {
    // 저장이 막힌 브라우저에서는 저장하지 않는다
  }
}

export const session = {
  get: read,
  set: (s: Session) => write(s),
  updateMember: (m: Partial<Member>) => {
    const s = read()
    if (s) write({ ...s, member: { ...s.member, ...m } })
  },
  clear: () => write(null),
}

/** 지금 로그인한 회원 (없으면 null). 세션이 바뀌면 다시 그린다 */
export function useMember(): Member | null {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => read()?.member ?? null,
  )
}

// ── 요청 ──
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  constructor(status: number, code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

type Options = { method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; body?: unknown; auth?: boolean }

const networkError = () => new ApiError(0, 'NETWORK', '서버에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.')

/** 실패 응답을 ApiError로. member-service { error: { code, message } } · interview-service { code, message } 둘 다 읽는다 */
async function toApiError(res: Response) {
  const json = await res.json().catch(() => null)
  return new ApiError(res.status, json?.error?.code ?? json?.code ?? 'UNKNOWN', json?.error?.message ?? json?.message ?? '요청을 처리하지 못했어요.')
}

async function send<T>(path: string, { method = 'GET', body, auth = false }: Options, token?: string): Promise<T> {
  let res: Response
  try {
    res = await fetch(BASE + path, {
      method,
      headers: { ...(body !== undefined && { 'Content-Type': 'application/json' }), ...(auth && token && { Authorization: `Bearer ${token}` }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw networkError()
  }
  if (!res.ok) throw await toApiError(res)
  const json = await res.json().catch(() => null)
  return json?.data as T
}

// access token이 만료되면(401) refresh token으로 한 번만 새로 받고 다시 요청한다. 동시에 여러 요청이 401이어도 재발급은 한 번
let refreshing: Promise<string | null> | null = null
function refreshAccessToken(): Promise<string | null> {
  refreshing ??= (async () => {
    const s = read()
    if (!s) return null
    try {
      const t = await send<{ accessToken: string; refreshToken: string }>('/api/auth/refresh', { method: 'POST', body: { refreshToken: s.refreshToken } })
      write({ ...s, accessToken: t.accessToken, refreshToken: t.refreshToken })
      return t.accessToken
    } catch {
      write(null)
      return null
    }
  })().finally(() => (refreshing = null))
  return refreshing
}

export async function api<T>(path: string, options: Options = {}): Promise<T> {
  if (!options.auth) return send<T>(path, options)
  try {
    return await send<T>(path, options, read()?.accessToken)
  } catch (e) {
    if (!(e instanceof ApiError) || e.status !== 401) throw e
    const token = await refreshAccessToken()
    if (!token) throw e
    return send<T>(path, options, token)
  }
}

/**
 * SSE 요청 (POST, 로그인 필요). 이벤트가 끝날 때마다 onEvent를 부르고, 스트림이 닫히면 끝난다.
 * 시작 전 실패는 서버가 JSON으로 주므로 Accept에 JSON도 넣는다 (text/event-stream만 보내면 서버가 빈 500을 준다).
 * 연결이 끊겨도 서버 저장은 됐을 수 있어서 다시 보내지 않는다. onEvent가 던진 오류는 그대로 올라간다
 */
export async function stream(path: string, body: unknown, onEvent: (event: string, data: string) => void): Promise<void> {
  const json = JSON.stringify(body)
  const open = async (token?: string) => {
    try {
      return await fetch(BASE + path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream, application/json', ...(token && { Authorization: `Bearer ${token}` }) },
        body: json,
      })
    } catch {
      throw networkError()
    }
  }

  let res = await open(read()?.accessToken)
  if (res.status === 401) {
    const token = await refreshAccessToken()
    if (token) res = await open(token)
  }
  if (!res.ok || !res.body) throw await toApiError(res)

  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
  const push = createSseParser(onEvent)
  try {
    for (;;) {
      const next = await reader.read().catch(() => {
        throw networkError()
      })
      if (next.done) return
      push(next.value)
    }
  } finally {
    // 다 읽었거나 도중에 그만둔 경우 모두 연결을 닫는다. 닫기 실패가 원래 오류를 덮지 않게 한다
    reader.cancel().catch(() => {})
  }
}

// ── 회원 · 인증 ──
type Tokens = { accessToken: string; refreshToken: string }

export async function login(email: string, password: string) {
  const r = await api<Tokens & { member_info: Member }>('/api/auth/login', { method: 'POST', body: { email, password } })
  const { memberId, nickname, job } = r.member_info
  session.set({ accessToken: r.accessToken, refreshToken: r.refreshToken, member: { memberId, email, nickname, job, provider: 'email' } })
}

export async function logout() {
  const s = read()
  session.clear()
  // 서버에서 refresh token을 지운다. 실패해도 이 브라우저에서는 이미 로그아웃
  if (s) await api('/api/auth/logout', { method: 'POST', body: { refreshToken: s.refreshToken } }).catch(() => {})
}

/** 새로고침 뒤에도 토큰이 살아 있는지 확인하고 이메일을 채운다 */
export async function fetchMe() {
  const me = await api<Omit<Member, 'provider'>>('/api/auth/me', { auth: true })
  // 서버에 없는 값(undefined)으로 덮어쓰지 않는다
  session.updateMember(Object.fromEntries(Object.entries(me).filter(([, v]) => v !== undefined && v !== null)))
  return me
}

/** 마이페이지에서 바꾼 값 저장 (닉네임 · 직무 중 바뀐 것만). 성공하면 세션도 바로 맞춘다 */
export async function updateProfile(patch: { nickname?: string; job?: JobCode }) {
  await api('/api/members', { method: 'PATCH', body: patch, auth: true })
  session.updateMember(patch)
}

// 비밀번호 찾기: 가입된 이메일로 코드 → 코드 + 새 비밀번호로 바로 변경 (임시 비밀번호 없음)
export const sendResetCode = (email: string) => api('/api/members/email', { method: 'POST', body: { email, purpose: 'PASSWORD_RESET' } })
export const resetPassword = (email: string, verificationCode: string, newPassword: string) => api('/api/members/password-reset', { method: 'POST', body: { email, verificationCode, newPassword } })

/** 마이페이지 비밀번호 변경 (이메일 가입자만). 현재 비밀번호가 틀리면 INVALID_PASSWORD */
export const changePassword = (currentPassword: string, newPassword: string) => api('/api/members/password', { method: 'PATCH', body: { currentPassword, newPassword }, auth: true })

export const sendSignupCode = (email: string) => api('/api/members/email', { method: 'POST', body: { email, purpose: 'REGISTER' } })
export const verifySignupCode = (email: string, code: string) => api('/api/members/email-verify', { method: 'POST', body: { email, code } })
export const register = (body: { email: string; password: string; nickname: string; job: JobCode }) =>
  api<{ id: string }>('/api/members/register', { method: 'POST', body })

// ── 카카오 ──
const KAKAO_STATE = 'prepair.kakao-state'
export const kakaoRedirectUri = () => `${window.location.origin}/auth/kakao/callback`

/** 카카오 로그인 화면으로 보낸다. state를 만들어 두고 돌아왔을 때 같은지 확인한다(다른 사이트가 시작한 로그인 막기) */
export async function startKakaoLogin() {
  const state = crypto.randomUUID()
  sessionStorage.setItem(KAKAO_STATE, state)
  const q = new URLSearchParams({ state, redirectUri: kakaoRedirectUri() })
  const { url } = await api<{ url: string }>(`/api/auth/kakao/url?${q}`)
  window.location.assign(url)
}

export const peekKakaoState = () => sessionStorage.getItem(KAKAO_STATE)

export function takeKakaoState() {
  const s = sessionStorage.getItem(KAKAO_STATE)
  sessionStorage.removeItem(KAKAO_STATE)
  return s
}

type KakaoLogin = Tokens & { isNewMember: false; memberId: string; nickname?: string }
type KakaoNew = { isNewMember: true; registrationToken: string; prefilledData: { email: string; nickname: string } }

/** 카카오에서 돌아온 code 처리: 기존 회원이면 바로 로그인, 새 회원이면 가입에 쓸 등록 토큰을 돌려준다 */
export async function kakaoCallback(code: string): Promise<KakaoNew | null> {
  const r = await api<KakaoLogin | KakaoNew>('/api/auth/kakao/callback', { method: 'POST', body: { code, redirectUri: kakaoRedirectUri() } })
  if (r.isNewMember) return r
  session.set({ accessToken: r.accessToken, refreshToken: r.refreshToken, member: { memberId: r.memberId, nickname: r.nickname, provider: 'kakao' } })
  return null
}

export async function kakaoRegister(body: { registrationToken: string; job: JobCode }, prefilled: { email: string; nickname: string }) {
  const r = await api<Tokens & { memberId: string; nickname?: string }>('/api/auth/kakao/register', { method: 'POST', body })
  session.set({
    accessToken: r.accessToken,
    refreshToken: r.refreshToken,
    member: { memberId: r.memberId, email: prefilled.email, nickname: r.nickname ?? prefilled.nickname, job: body.job, provider: 'kakao' },
  })
}
