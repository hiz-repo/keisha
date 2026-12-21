import type { RefObject } from 'react'
import { PRESETS, type Preset } from './groups.ts'
import { CircleIcon, CompanyIcon, LabIcon, PlusIcon } from './icons.tsx'

const ICONS = { company: CompanyIcon, lab: LabIcon, circle: CircleIcon }

type Props = {
  ref: RefObject<HTMLDivElement | null>
  onPick: (preset: Preset) => void
  onScratch: () => void
}

export function PresetPicker({ ref, onPick, onScratch }: Props) {
  return (
    <div ref={ref} className="presets" role="group" aria-labelledby="presets">
      <p id="presets" className="presets-label">
        グループを選ぶ
      </p>
      {PRESETS.map((preset) => {
        const Icon = ICONS[preset.id]
        return (
          <button
            key={preset.id}
            type="button"
            className="preset"
            aria-label={`${preset.label}（${preset.groups.join('、')}）`}
            onClick={() => onPick(preset)}
          >
            <Icon />
            {preset.label}
          </button>
        )
      })}
      <button type="button" className="scratch" onClick={onScratch}>
        <PlusIcon />
        自分で設定
      </button>
    </div>
  )
}
