export function InterviewEmptyState({ kind }: { kind: 'text' | 'video' }) {
  const isText = kind === 'text'

  return (
    <div className="flex min-h-[32svh] flex-col items-center justify-center gap-2 px-4 py-8 text-center break-keep sm:-mt-10 sm:min-h-[calc(var(--panel-h)*0.92)]">
      <h2 className="text-xl font-semibold tracking-[-0.02em] text-paper">
        {isText ? '어떤 질문으로 연습해 볼까요?' : '면접 연습을 기록으로 남겨보세요.'}
      </h2>
      <p className="text-sm leading-[22px] text-soft">
        {isText
          ? '왼쪽 목록에서 질문을 선택하거나, 새 질문을 받아 보세요.'
          : '왼쪽 아래에서 화상 면접을 시작하면, 이곳에서 결과를 확인할 수 있어요.'}
      </p>
    </div>
  )
}
