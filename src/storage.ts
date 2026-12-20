import { MAX_COUNT, MAX_GROUPS, type Group } from './groups.ts'
import { UNITS, type Rounding, type UnitSetting } from './split.ts'

export type Settings = {
  groups: Group[]
  /** 0〜100 */
  slope: number
  unit: UnitSetting
  rounding: Rounding
}

export const MAX_TOTAL = 99999999

const SETTINGS_KEY = 'keisha:settings'
const TOTAL_KEY = 'keisha:total'

const DEFAULT_SETTINGS: Settings = {
  groups: [
    { id: 1, name: '管理職', count: 1 },
    { id: 2, name: '社員', count: 1 },
  ],
  slope: 30,
  unit: 'auto',
  rounding: 'over',
}

const isIntegerIn = (
  value: unknown,
  min: number,
  max: number,
): value is number =>
  typeof value === 'number' &&
  Number.isInteger(value) &&
  value >= min &&
  value <= max

function isSettings(value: unknown): value is Settings {
  if (typeof value !== 'object' || value === null) return false
  const { groups, slope, unit, rounding } = value as Settings
  return (
    Array.isArray(groups) &&
    isIntegerIn(groups.length, 1, MAX_GROUPS) &&
    groups.every(
      (group) =>
        Number.isInteger(group?.id) &&
        typeof group.name === 'string' &&
        isIntegerIn(group.count, 0, MAX_COUNT),
    ) &&
    isIntegerIn(slope, 0, 100) &&
    (unit === 'auto' || UNITS.includes(unit)) &&
    (rounding === 'over' || rounding === 'under')
  )
}

// ストレージが使えない環境では、保存せずに動かす
function read(getStorage: () => Storage, key: string): unknown {
  try {
    return JSON.parse(getStorage().getItem(key) ?? 'null')
  } catch {
    return null
  }
}

function write(getStorage: () => Storage, key: string, value: unknown) {
  try {
    getStorage().setItem(key, JSON.stringify(value))
  } catch {
    return
  }
}

export function loadSettings(): Settings {
  const saved = read(() => localStorage, SETTINGS_KEY)
  return isSettings(saved) ? saved : DEFAULT_SETTINGS
}

export function saveSettings(settings: Settings) {
  write(() => localStorage, SETTINGS_KEY, settings)
}

// 金額は会ごとに変わるので、タブを開いている間だけ覚えておく
export function loadTotal(): number {
  const saved = read(() => sessionStorage, TOTAL_KEY)
  return isIntegerIn(saved, 0, MAX_TOTAL) ? saved : 0
}

export function saveTotal(total: number) {
  write(() => sessionStorage, TOTAL_KEY, total)
}
