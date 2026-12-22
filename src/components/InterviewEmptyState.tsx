export function InterviewEmptyState({ kind }: { kind: 'text' | 'video' }) {
  if (kind === 'text') {
    return (
      <div className="flex min-h-[32svh] flex-col items-center justify-center px-4 py-8 text-center sm:mt-[36px] sm:min-h-[60svh] sm:py-0">
        <div aria-hidden className="relative mb-5 h-[112px] w-[140px] shrink-0">
          <div className="absolute top-1 left-7 h-[76px] w-[100px] rotate-[8deg] rounded-xl bg-[#e9f2ff]" />
          <div className="absolute top-3 left-3 h-[80px] w-[110px] -rotate-[5deg] rounded-xl bg-[#f0f5fc]" />
          <div className="absolute top-6 left-3 h-[80px] w-[116px] rounded-xl border border-[#edf1f6] bg-white px-4 py-3 shadow-[0_4px_12px_-7px_rgba(45,70,110,0.18)]">
            <svg viewBox="0 0 24 24" fill="currentColor" className="size-[18px] text-[#6c9fe4]"><path d="M6 3a4 4 0 0 0-4 4v7a4 4 0 0 0 4 4h1v3a1 1 0 0 0 1.6.8L13.67 18H18a4 4 0 0 0 4-4V7a4 4 0 0 0-4-4H6Z" /></svg>
            <div className="mt-2 h-[3px] w-[66px] rounded-full bg-[#e4e8ef]" />
            <div className="mt-[5px] h-[3px] w-[46px] rounded-full bg-[#edf0f5]" />
          </div>
        </div>
        <h2 className="text-[16px] leading-6 font-semibold tracking-[-0.02em] text-[#414c5c]">어떤 질문으로 연습해 볼까요?</h2>
        <p className="mt-2 min-h-[44px] text-[12px] leading-[22px] font-normal break-keep text-[#8a95a5]">왼쪽 목록에서 질문을 선택하거나, 새 질문을 받아 보세요.</p>
      </div>
    )
  }
  return (
    <div className="flex min-h-[32svh] flex-col items-center justify-center px-4 py-8 text-center sm:mt-[36px] sm:min-h-[60svh] sm:py-0">
      <div aria-hidden className="mb-5 flex h-[112px] w-[140px] shrink-0 items-center justify-center">
      <div className="relative h-[92px] w-[120px]">
        <div className="absolute top-2.5 left-2 h-[82px] w-[112px] rounded-xl bg-[#e9f2ff]" />
        <svg viewBox="0 0 112 82" fill="none" className="absolute top-0 left-0 h-[82px] w-[112px] rounded-xl border border-[#edf1f6] bg-white shadow-[0_4px_12px_-7px_rgba(45,70,110,0.18)]">
          <circle cx="28" cy="29" r="13" stroke="#e8eef8" strokeWidth="4.5" />
          <circle cx="28" cy="29" r="13" stroke="#8db0e2" strokeWidth="4.5" strokeLinecap="round" strokeDasharray="56 82" transform="rotate(-90 28 29)" />
          <rect x="51" y="22" width="43" height="3" rx="1.5" fill="#e4e8ef" />
          <rect x="51" y="31" width="31" height="3" rx="1.5" fill="#edf0f5" />
          <rect x="15" y="56" width="80" height="3" rx="1.5" fill="#e4e8ef" />
          <rect x="15" y="65" width="58" height="3" rx="1.5" fill="#edf0f5" />
        </svg>
      </div>
      </div>
      <h2 className="text-[16px] leading-6 font-semibold tracking-[-0.02em] text-[#414c5c]">면접 연습을 기록으로 남겨보세요.</h2>
      <p className="mt-2 min-h-[44px] max-w-[360px] text-[12px] leading-[22px] font-normal break-keep text-[#8a95a5]">
        왼쪽 아래에서 화상 면접을 시작하면, 이곳에서 결과를 확인할 수 있어요.
      </p>
    </div>
  )
}
