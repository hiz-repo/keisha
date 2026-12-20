import { useState, type KeyboardEvent, type PointerEvent } from 'react'
import { flushSync } from 'react-dom'

type Drag = {
  from: number
  to: number
  startY: number
  offset: number
  rowHeight: number
  phase: 'moving' | 'settling'
}

export const SETTLE_MS = 160

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max)

/** 高さの揃ったリストを、つまみのドラッグか上下キーで並べ替える */
export function useDragReorder(
  rowCount: number,
  onMove: (from: number, to: number) => void,
) {
  const [drag, setDrag] = useState<Drag | null>(null)
  const lastIndex = rowCount - 1

  const start = (e: PointerEvent, index: number) => {
    if (drag || e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    setDrag({
      from: index,
      to: index,
      startY: e.clientY,
      offset: 0,
      rowHeight: e.currentTarget.closest('li')!.offsetHeight,
      phase: 'moving',
    })
  }

  const move = (e: PointerEvent) => {
    if (drag?.phase !== 'moving') return
    const { from, rowHeight, startY } = drag
    const offset = clamp(
      e.clientY - startY,
      -from * rowHeight,
      (lastIndex - from) * rowHeight,
    )
    setDrag({ ...drag, offset, to: from + Math.round(offset / rowHeight) })
  }

  const end = () => {
    if (drag?.phase !== 'moving') return
    const { from, to, rowHeight } = drag
    setDrag({ ...drag, offset: (to - from) * rowHeight, phase: 'settling' })
    setTimeout(() => {
      setDrag(null)
      onMove(from, to)
    }, SETTLE_MS)
  }

  const moveByKey = (e: KeyboardEvent<HTMLElement>, index: number) => {
    const step = { ArrowUp: -1, ArrowDown: 1 }[e.key]
    if (!step || drag) return
    e.preventDefault()
    const grip = e.currentTarget
    flushSync(() => onMove(index, clamp(index + step, 0, lastIndex)))
    grip.focus()
  }

  const offsetOf = (index: number) => {
    if (!drag) return 0
    const { from, to, offset, rowHeight } = drag
    if (index === from) return offset
    if (index > from && index <= to) return -rowHeight
    if (index < from && index >= to) return rowHeight
    return 0
  }

  return {
    sorting: drag !== null,
    phaseOf: (index: number) => (index === drag?.from ? drag.phase : undefined),
    offsetOf,
    gripProps: (index: number) => ({
      onPointerDown: (e: PointerEvent) => start(e, index),
      onPointerMove: move,
      onPointerUp: end,
      onPointerCancel: end,
      onKeyDown: (e: KeyboardEvent<HTMLElement>) => moveByKey(e, index),
    }),
  }
}
