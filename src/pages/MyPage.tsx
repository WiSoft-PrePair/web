import { AnimatePresence, motion } from 'motion/react'
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { AppShell, PageTitle } from '../components/AppShell'
import { BottomSheet } from '../components/BottomSheet'
import { tossButton } from '../components/auth'
import { JobPicker } from '../components/JobPicker'
import { jobTitle } from '../components/jobs'
import { ApiError, changePassword, fetchMe, updateProfile, useMember } from '../lib/api'

const EASE = [0.22, 1, 0.36, 1] as const

type Sheet = 'nickname' | 'job' | 'password' | null

/**
 * 마이페이지 (토스식 목록): 묶음별 흰 카드(내 정보: 이메일(보기만)·닉네임·직무). 로그아웃·회원 탈퇴는 헤더 프로필 메뉴로 옮김. 넓은 화면은 90% 크기.
 * 행 = 이름 | 현재 값 + 화살표, 누르면 편집 창(모바일은 아래에서, 넓은 화면은 가운데).
 * 닉네임은 확인 후 저장하고 직무는 선택하면 바로 저장한다.
 */
export default function MyPage() {
  // 화면 값은 로그인 세션의 내 정보에서 바로 읽는다. 들어올 때 서버의 최신 값으로 한 번 맞추고, 바꾸면 서버에 저장 → 세션 갱신 → 다시 그림
  const member = useMember()
  const navigate = useNavigate()
  useEffect(() => {
    fetchMe().catch(() => {})
  }, [])
  const nickname = member?.nickname ?? ''
  const accountEmail = member?.email ?? ''
  const job = member?.job ?? ''
  const [sheet, setSheet] = useState<Sheet>(null)
  const [savingNickname, setSavingNickname] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const toastTimer = useRef<number>(undefined)

  const notify = (text: string) => {
    setToast(text)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 1600)
  }

  const save = (patch: Parameters<typeof updateProfile>[0]) =>
    updateProfile(patch).then(
      () => notify('저장했어요'),
      () => notify('저장하지 못했어요. 다시 시도해 주세요'),
    )

  return (
    <AppShell header="inset">
      {/* 넓은 화면은 전체를 90% 크기로 (모바일은 입력칸 확대 문제로 그대로) */}
      <div className="mx-auto max-w-[560px] sm:[zoom:0.9]">
        <PageTitle title="마이페이지" />

        <Section title="내 정보">
          {/* 로그인 이메일은 바꿀 수 없어 보기만 (화살표 없음) */}
          <InfoRow label="이메일" value={accountEmail} />
          <ValueRow label="닉네임" value={nickname} onClick={() => setSheet('nickname')} />
          <ValueRow label="직무" value={jobTitle(job)} onClick={() => setSheet('job')} />
          {/* 이메일로 가입한 사람만: 카카오 가입자는 비밀번호를 정한 적이 없다 */}
          {member?.provider === 'email' && <ValueRow label="비밀번호 변경" value="" onClick={() => setSheet('password')} />}
        </Section>

        {/* 앱 화면엔 푸터가 없어 약관은 설정 목록 맨 아래에서 찾게 한다 */}
        <Section title="약관 및 정책">
          <ValueRow label="이용약관" value="" onClick={() => navigate('/terms')} />
          <ValueRow label="개인정보처리방침" value="" onClick={() => navigate('/privacy')} />
        </Section>
      </div>

      <BottomSheet
        open={sheet === 'nickname'}
        title="닉네임 변경"
        compact // 닉네임은 12자까지라 좁은 창으로 충분하다
        onClose={() => {
          if (!savingNickname) setSheet(null)
        }}
      >
        <NicknameEdit
          initial={nickname}
          saving={savingNickname}
          onSave={async (value) => {
            setSavingNickname(true)
            try {
              await updateProfile({ nickname: value })
              setSheet(null)
              notify('저장했어요')
            } finally {
              setSavingNickname(false)
            }
          }}
        />
      </BottomSheet>
      <BottomSheet open={sheet === 'job'} title="직무" desc="고른 직무에 맞춰 질문을 골라 드려요." onClose={() => setSheet(null)}>
        <JobPicker
          value={job}
          onChange={(code) => {
            setSheet(null)
            if (code !== job) save({ job: code })
          }}
        />
      </BottomSheet>
      <BottomSheet open={sheet === 'password'} title="비밀번호 변경" desc="지금 비밀번호를 확인한 뒤 바꿔 드려요." onClose={() => setSheet(null)}>
        <PasswordEdit
          onDone={() => {
            setSheet(null)
            notify('비밀번호를 바꿨어요')
          }}
        />
      </BottomSheet>

      {/* 저장 알림 */}
      <AnimatePresence>
        {toast && (
          <motion.p
            role="status"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.25, ease: EASE }}
            className="fixed bottom-8 left-1/2 z-30 -translate-x-1/2 rounded-full border border-line bg-card px-4 py-2 text-[13px] whitespace-nowrap text-paper shadow-[0_10px_30px_-8px_rgba(0,0,0,0.35)]"
          >
            {toast}
          </motion.p>
        )}
      </AnimatePresence>
    </AppShell>
  )
}

/* ───────── 목록 ───────── */

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="mb-2 px-1 text-[13px] font-medium text-mute">{title}</h2>
      <div className="rounded-2xl bg-card p-1.5 shadow-card">{children}</div>
    </section>
  )
}

// 커서를 올리면 바탕 없이 글자만 진해진다 (이름 sub → paper, 값 mute → soft)
const rowClass = 'flex w-full items-center gap-4 rounded-xl px-3.5 py-3.5 text-left'

function ValueRow({ label, value, onClick }: { label: string; value: ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={`group ${rowClass}`}>
      <span className="shrink-0 text-[16px] text-sub transition-colors group-hover:text-paper">{label}</span>
      {value && <span className="ml-auto min-w-0 truncate text-[15px] text-mute transition-colors group-hover:text-soft">{value}</span>}
      <svg viewBox="0 0 24 24" className={`${value ? '' : 'ml-auto '}h-4 w-4 shrink-0 text-dim transition-colors group-hover:text-soft`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="m9 5 7 7-7 7" />
      </svg>
    </button>
  )
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center gap-4 px-3.5 py-3.5">
      <span className="shrink-0 text-[16px] text-sub">{label}</span>
      <span className="ml-auto min-w-0 truncate text-[15px] text-mute">{value}</span>
    </div>
  )
}

/* ───────── 편집 창 ───────── */

function NicknameEdit({
  initial,
  saving,
  onSave,
}: {
  initial: string
  saving: boolean
  onSave: (value: string) => Promise<void>
}) {
  const max = 12
  const [value, setValue] = useState(initial)
  const [error, setError] = useState('')
  const trimmed = value.trim()
  const canSave = trimmed !== '' && trimmed !== initial.trim() && !saving

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!canSave) return
    setError('')
    try {
      await onSave(trimmed)
    } catch (err) {
      setError(err instanceof ApiError && err.message ? err.message : '저장하지 못했어요. 다시 시도해 주세요.')
    }
  }

  return (
    <form onSubmit={submit}>
      {/* 입력칸·버튼은 비밀번호 변경 창과 같은 모양 (입력 창 공통: 테두리 없는 옅은 회색 칸, 닫기는 오른쪽 위 ✕, 아래 꽉 찬 확인 버튼 하나) */}
      <div className="flex items-center rounded-2xl border border-transparent bg-tint/[0.04] px-4 transition-colors focus-within:border-dim focus-within:bg-card">
        <input
          autoFocus
          aria-label="닉네임"
          aria-describedby={error ? 'nickname-count nickname-error' : 'nickname-count'}
          aria-invalid={error !== '' || undefined}
          maxLength={max}
          placeholder="닉네임을 입력해 주세요"
          readOnly={saving}
          value={value}
          onChange={(e) => {
            setValue(e.target.value)
            setError('')
          }}
          className="min-w-0 flex-1 bg-transparent py-3.5 text-[16px] leading-6 text-paper outline-none placeholder:text-dim"
        />
        <span id="nickname-count" className="ml-3 shrink-0 text-[12px] text-mute tabular-nums">
          <span className="sr-only">글자 수 </span>{value.length}/{max}
        </span>
      </div>
      {error && <p id="nickname-error" role="alert" className="px-1 pt-3 text-[13px] text-[#f04452]">{error}</p>}
      <button type="submit" disabled={!canSave} className={`mt-6 ${tossButton}`}>
        {saving ? '저장 중…' : '저장'}
      </button>
    </form>
  )
}

/** 비밀번호 변경: 지금 비밀번호 · 새 비밀번호(8자 이상), 아래 변경 버튼 하나(닫기는 ✕). 지금 비밀번호가 틀리면 칸 아래에 알려 준다 */
function PasswordEdit({ onDone }: { onDone: () => void }) {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const canSave = current.length >= 8 && next.length >= 8 && current !== next && !busy
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!canSave) return
    setBusy(true)
    setError('')
    try {
      await changePassword(current, next)
      onDone()
    } catch (err) {
      setError(err instanceof ApiError && err.code === 'INVALID_PASSWORD' ? '지금 비밀번호가 맞지 않아요.' : err instanceof Error ? err.message : '비밀번호를 바꾸지 못했어요.')
      setBusy(false)
    }
  }
  const field = 'w-full rounded-2xl border border-transparent bg-tint/[0.04] px-4 py-3.5 text-[16px] leading-6 text-paper outline-none transition-colors placeholder:text-dim focus:border-dim focus:bg-card'
  return (
    <form onSubmit={submit} className="space-y-2">
      <input autoFocus type="password" autoComplete="current-password" aria-label="지금 비밀번호" placeholder="지금 비밀번호" value={current} onChange={(e) => setCurrent(e.target.value)} className={field} />
      <input type="password" autoComplete="new-password" aria-label="새 비밀번호" placeholder="새 비밀번호 (8자 이상)" value={next} onChange={(e) => setNext(e.target.value)} className={field} />
      {error ? (
        <p role="alert" className="px-1 pt-1 text-[13px] text-[#f04452]">
          {error}
        </p>
      ) : (
        current && next && current === next && <p className="px-1 pt-1 text-[13px] text-mute">지금과 다른 비밀번호로 정해 주세요.</p>
      )}
      <div className="pt-4">
        <button type="submit" disabled={!canSave} className={tossButton}>
          {busy ? '바꾸는 중…' : '변경'}
        </button>
      </div>
    </form>
  )
}
