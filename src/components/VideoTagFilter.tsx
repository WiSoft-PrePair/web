import { interviewSets } from '../data/interviewSets'
import { FilterMenu } from './ListFilters'

export function VideoTagFilter({ active, onChange, counts = {} }: { active: string; onChange: (tag: string) => void; counts?: Partial<Record<string, number>> }) {
  const tabs = [
    { key: '전체', label: '전체', count: interviewSets.reduce((total, set) => total + (counts[set.name] ?? 0), 0) },
    ...interviewSets.map(set => ({ key: set.name, label: set.name, count: counts[set.name] ?? 0 })),
  ]
  return (
    <div className="mt-1.5 flex justify-end px-1">
      <FilterMenu tabs={tabs} active={active} onTab={onChange} alignEnd triggerClassName="px-2 py-1 text-[12px] text-mute hover:text-soft" />
    </div>
  )
}
