import { useEffect, useRef, useState } from 'react'
import { copyText } from './clipboard.ts'
import { formatNumber, formatSigned } from './format.ts'
import { GroupList } from './GroupList.tsx'
import { groupLabel, MAX_GROUPS, type Group } from './groups.ts'
import { CheckIcon, CopyIcon, PlusIcon, TuneIcon } from './icons.tsx'
import { Mug } from './Mug.tsx'
import { NumberField } from './NumberField.tsx'
import { SettingsSheet } from './SettingsSheet.tsx'
import { SlopeSlider } from './SlopeSlider.tsx'
import { split, type Rounding } from './split.ts'
import {
  loadSettings,
  loadTotal,
  MAX_TOTAL,
  saveSettings,
  saveTotal,
  type Settings,
} from './storage.ts'

type CopyState = 'idle' | 'copied' | 'failed'

const COPY_LABELS: Record<CopyState, string> = {
  idle: 'コピー',
  copied: 'コピーしました',
  failed: 'コピーできませんでした',
}

function App() {
  const [settings, setSettings] = useState(loadSettings)
  const [total, setTotal] = useState(loadTotal)
  const [newGroupId, setNewGroupId] = useState<number | null>(null)
  const [copyState, setCopyState] = useState<CopyState>('idle')
  const sheetRef = useRef<HTMLDialogElement>(null)

  useEffect(() => saveSettings(settings), [settings])
  useEffect(() => saveTotal(total), [total])
  useEffect(() => {
    if (copyState === 'idle') return
    const timer = setTimeout(() => setCopyState('idle'), 2000)
    return () => clearTimeout(timer)
  }, [copyState])

  const { groups, slope, unit, rounding } = settings
  const resultFor = (rounding: Rounding) =>
    split({
      total,
      counts: groups.map((group) => group.count),
      slope: slope / 100,
      unit,
      rounding,
    })
  const results = { over: resultFor('over'), under: resultFor('under') }
  const result = results[rounding]

  const payers = groups.flatMap((group, i) =>
    group.count > 0
      ? [{ label: groupLabel(group, i), amount: result.amounts[i] }]
      : [],
  )
  const ready = total > 0 && payers.length > 0

  const updateSettings = (patch: Partial<Settings>) =>
    setSettings((prev) => ({ ...prev, ...patch }))

  const updateGroups = (update: (groups: Group[]) => Group[]) =>
    setSettings((prev) => ({ ...prev, groups: update(prev.groups) }))

  const addGroup = () => {
    const id = Math.max(...groups.map((group) => group.id)) + 1
    updateGroups((prev) => [...prev, { id, name: '', count: 1 }])
    setNewGroupId(id)
  }

  const copy = async () => {
    if (!ready) {
      document.getElementById('total')?.focus()
      return
    }
    const text = payers
      .map(({ label, amount }) => `${label}：${amount}円`)
      .join('\n')
    setCopyState((await copyText(text)) ? 'copied' : 'failed')
  }

  return (
    <div className="app" style={{ '--slope': slope / 100 }}>
      <div className="beer" aria-hidden="true" />

      <header className="header">
        <Mug />
        <h1>keisha</h1>
      </header>

      <main className="main">
        <label className="total">
          <NumberField
            id="total"
            className="number"
            label="合計金額"
            value={total}
            max={MAX_TOTAL}
            placeholder="0"
            autoFocus={total === 0}
            onChange={setTotal}
          />
          円
        </label>

        <section className="card" aria-label="1人あたりの支払額">
          <div className="card-body">
            <GroupList
              groups={groups}
              amounts={result.amounts}
              shares={result.shares}
              newGroupId={newGroupId}
              onChange={(id, patch) =>
                updateGroups((prev) =>
                  prev.map((g) => (g.id === id ? { ...g, ...patch } : g)),
                )
              }
              onMove={(from, to) =>
                updateGroups((prev) =>
                  prev.toSpliced(from, 1).toSpliced(to, 0, prev[from]),
                )
              }
              onRemove={(id) =>
                updateGroups((prev) => prev.filter((g) => g.id !== id))
              }
            />
            {groups.length < MAX_GROUPS && (
              <button type="button" className="add" onClick={addGroup}>
                <PlusIcon />
                グループ
              </button>
            )}
          </div>
          <div className="card-foot">
            <button
              type="button"
              className="unit"
              aria-haspopup="dialog"
              onClick={() => sheetRef.current?.showModal()}
            >
              <TuneIcon />
              {formatNumber(result.unit)}円単位
            </button>
            <p className="diff">
              {result.diff < 0 ? '不足' : 'あまり'}
              <b className="number">{formatSigned(result.diff)}円</b>
            </p>
          </div>
        </section>

        <div className="controls">
          <SlopeSlider
            value={slope}
            valueText={payers
              .map(({ label, amount }) => `${label} ${amount}円`)
              .join('、')}
            topLabel={payers[0]?.label ?? groupLabel(groups[0], 0)}
            onChange={(slope) => updateSettings({ slope })}
          />
          <button
            type="button"
            className="primary"
            data-state={ready ? copyState : 'waiting'}
            onClick={copy}
          >
            {copyState === 'copied' ? <CheckIcon /> : <CopyIcon />}
            <span aria-live="polite">{COPY_LABELS[copyState]}</span>
          </button>
        </div>
      </main>

      <footer className="footer">© 2026 Hidezo Suganuma</footer>

      <SettingsSheet
        ref={sheetRef}
        unit={unit}
        rounding={rounding}
        diffs={{ over: results.over.diff, under: results.under.diff }}
        onUnitChange={(unit) => updateSettings({ unit })}
        onRoundingChange={(rounding) => updateSettings({ rounding })}
      />
    </div>
  )
}

export default App
