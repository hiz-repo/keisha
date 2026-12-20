export const UNITS = [1, 10, 100, 500, 1000, 10000] as const

export type Unit = (typeof UNITS)[number]
export type UnitSetting = Unit | 'auto'

/** over: 多めに集めて余りを出す / under: 少なめに集めて不足を出す */
export type Rounding = 'over' | 'under'

export type SplitInput = {
  total: number
  /** 先頭のグループほど多く払う */
  counts: number[]
  /** 0 = 完全平等, 1 = 先頭のグループのみ支払い */
  slope: number
  unit: UnitSetting
  rounding: Rounding
}

export type SplitResult = {
  /** 1人あたりの支払額 */
  amounts: number[]
  /** 丸める前の支払額の、最大額に対する比率（0〜1） */
  shares: number[]
  unit: Unit
  /** 集金額 − 合計金額 */
  diff: number
}

const EPSILON = 1e-9

/** 傾斜を上げると、中央で末尾のグループが0になり、最後は先頭だけが残る */
function weightsOf(size: number, slope: number): number[] {
  if (size <= 2) return [1, 1 - slope].slice(0, size)
  const last = size - 1
  const steepness = slope <= 0.5 ? slope * 2 : 1 + (slope * 2 - 1) * (last - 1)
  return Array.from({ length: size }, (_, i) =>
    Math.max(0, 1 - (steepness * i) / last),
  )
}

type Tier = { ideal: number; count: number; size: number }

/** 理想額が同じグループをまとめ、丸めで支払額がずれないようにする */
function toTiers(ideals: number[], counts: number[]): Tier[] {
  const tiers: Tier[] = []
  ideals.forEach((ideal, i) => {
    const prev = tiers.at(-1)
    if (prev && Math.abs(prev.ideal - ideal) < EPSILON) {
      prev.count += counts[i]
      prev.size += 1
    } else {
      tiers.push({ ideal, count: counts[i], size: 1 })
    }
  })
  return tiers
}

/** 切り上げと切り下げの全組み合わせから、理想額とのずれと端数が最小のものを選ぶ */
function roundTiers(
  tiers: Tier[],
  total: number,
  unit: number,
  rounding: Rounding,
): { amounts: number[]; diff: number } {
  const sign = rounding === 'over' ? 1 : -1
  let best = { amounts: [] as number[], diff: 0, cost: Infinity }

  const search = (amounts: number[], sum: number, deviation: number) => {
    const i = amounts.length
    if (i === tiers.length) {
      const diff = sum - total
      if (diff * sign < 0) return
      const cost = deviation + Math.abs(diff) / unit
      if (cost < best.cost - EPSILON) best = { amounts, diff, cost }
      return
    }
    const { ideal, count } = tiers[i]
    const floor = Math.floor(ideal / unit + EPSILON) * unit
    const ceil = Math.ceil(ideal / unit - EPSILON) * unit
    for (const amount of floor === ceil ? [floor] : [floor, ceil]) {
      // 下のグループが上のグループより多く払うことはない
      if (i > 0 && amount > amounts[i - 1]) continue
      search(
        [...amounts, amount],
        sum + amount * count,
        deviation + count * ((amount - ideal) / unit) ** 2,
      )
    }
  }
  search([], 0, 0)

  return {
    amounts: tiers.flatMap(({ size }, i) =>
      Array<number>(size).fill(best.amounts[i]),
    ),
    diff: best.diff,
  }
}

function baseUnit(average: number): Unit {
  if (average >= 50000) return 10000
  if (average >= 2000) return 1000
  if (average >= 1000) return 500
  if (average >= 200) return 100
  if (average >= 20) return 10
  return 1
}

export function split(input: SplitInput): SplitResult {
  const { total, counts, rounding } = input
  const people = counts.reduce((sum, count) => sum + count, 0)
  const zeros = counts.map(() => 0)
  if (total <= 0 || people === 0) {
    const unit = input.unit === 'auto' ? 1000 : input.unit
    return { amounts: zeros, shares: zeros, unit, diff: 0 }
  }

  const active = counts.flatMap((count, i) => (count > 0 ? [i] : []))
  const activeCounts = active.map((i) => counts[i])
  const weights = weightsOf(active.length, input.slope)
  const weightSum = weights.reduce((sum, w, i) => sum + w * activeCounts[i], 0)
  const tiers = toTiers(
    weights.map((w) => (total * w) / weightSum),
    activeCounts,
  )

  let unit = input.unit === 'auto' ? baseUnit(total / people) : input.unit
  let rounded = roundTiers(tiers, total, unit, rounding)
  if (input.unit === 'auto') {
    // 全員同額だとグループ間で端数を吸収できないので、許容幅を狭くする
    const tolerance = total * (tiers.length === 1 ? 0.05 : 0.1)
    while (Math.abs(rounded.diff) > tolerance && unit > 1) {
      unit = UNITS[UNITS.indexOf(unit) - 1]
      rounded = roundTiers(tiers, total, unit, rounding)
    }
  }

  const amounts = [...zeros]
  const shares = [...zeros]
  active.forEach((index, i) => {
    amounts[index] = rounded.amounts[i]
    shares[index] = weights[i]
  })
  return { amounts, shares, unit, diff: rounded.diff }
}
