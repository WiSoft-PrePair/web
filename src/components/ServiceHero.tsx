export function ServiceHero() {
  return (
    <section className="mx-auto text-left max-w-[1200px] px-5 pt-10 pb-[calc(10rem+env(safe-area-inset-bottom))] sm:px-8 lg:px-12 lg:pt-[clamp(64px,10svh,112px)]">
      <p className="text-[13px] font-semibold text-[#3182f6]">신입 개발자를 위한 AI 면접 파트너</p>
      <h1 className="-ml-[0.05em] mt-4 text-[clamp(22px,5.8vw,36px)] leading-[1.27] font-[750] tracking-[-0.045em] break-keep text-[#252B35] lg:text-[clamp(34px,3.5vw,44px)]">
        면접장에 들어가기 전,<br />
        PrePair와 먼저 연습해 보세요.
      </h1>
      <p className="mt-5 text-sm font-medium leading-[1.8] tracking-[-0.01em] break-keep text-[#737D89] lg:text-base">
        내 직무에 맞는 질문과 AI 피드백으로,
        혼자 준비하기 막막했던 면접을 함께 준비해요.
      </p>
    </section>
  )
}
