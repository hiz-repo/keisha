export type Group = { id: number; name: string; count: number }

export const MAX_GROUPS = 10
export const MAX_COUNT = 999

export const defaultLabel = (index: number) => `グループ${index + 1}`

export const groupLabel = (group: Group, index: number) =>
  group.name.trim() || defaultLabel(index)
