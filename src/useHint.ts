import { useEffect, useState } from 'react'

/** 消えるアニメーションの長さ。CSSの --hint-out に渡す */
export const HINT_OUT_MS = 700

type Phase = 'hidden' | 'shown' | 'leaving'

type Options = {
  /** 最初から出しておく */
  initiallyShown?: boolean
  /** 見えている間に利用者が何か操作したら消す */
  untilInteraction?: boolean
}

/**
 * 消すまで出しておき、ゆっくり消える吹き出し。
 * ready になるまでは出すのを待つ
 */
export function useHint(
  ready: boolean,
  { initiallyShown = false, untilInteraction = false }: Options = {},
) {
  const [phase, setPhase] = useState<Phase>(initiallyShown ? 'shown' : 'hidden')
  const visible = phase === 'leaving' || (phase === 'shown' && ready)

  useEffect(() => {
    if (phase !== 'leaving') return
    const timer = setTimeout(() => setPhase('hidden'), HINT_OUT_MS)
    return () => clearTimeout(timer)
  }, [phase])

  const listening = untilInteraction && visible && phase === 'shown'
  useEffect(() => {
    if (!listening) return
    // 出たときに入力していた欄への入力は、前の操作の続きなので数えない
    const typingIn = document.activeElement
    const leave = (event: Event) => {
      if (
        event.type === 'keydown' &&
        event.target === typingIn &&
        typingIn instanceof HTMLInputElement
      )
        return
      setPhase('leaving')
    }
    const options = { capture: true, passive: true }
    document.addEventListener('pointerdown', leave, options)
    document.addEventListener('keydown', leave, options)
    return () => {
      document.removeEventListener('pointerdown', leave, options)
      document.removeEventListener('keydown', leave, options)
    }
  }, [listening])

  return {
    phase: visible ? phase : 'hidden',
    show: () => setPhase('shown'),
    /** 見えていればゆっくり消し、まだ出ていなければ取りやめる */
    dismiss: () =>
      setPhase((prev) => (prev === 'shown' && ready ? 'leaving' : 'hidden')),
    /** アニメーションなしですぐ消す */
    clear: () => setPhase('hidden'),
  }
}
