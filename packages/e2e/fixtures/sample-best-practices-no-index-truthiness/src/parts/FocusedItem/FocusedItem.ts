import type { ListState } from '../ListState/ListState.ts'

export const getFocusedItem = (state: ListState): string => {
  const { focusedIndex, items } = state
  if (!focusedIndex) {
    return ''
  }
  return items[focusedIndex]
}

export const getFocusedItemFixed = (state: ListState): string => {
  const { focusedIndex, items } = state
  if (focusedIndex === -1) {
    return ''
  }
  return items[focusedIndex]
}

export const getLabels = (state: ListState): readonly string[] => {
  return state.items.map((item, index) => (index ? `, ${item}` : item))
}
