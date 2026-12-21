import type { ListState } from '../ListState/ListState.ts'

export const getSelectedIndex = (state: ListState): number => {
  return state.selectedIndex || -1
}

export const getSelectedIndexFixed = (state: ListState): number => {
  return state.selectedIndex ?? -1
}

export const getSelectedIndexOrFirst = (state: ListState): number => {
  return state.selectedIndex || 0
}

export const hasItems = (state: ListState): boolean => {
  return state.items.length > 0 && state.focusedIndex >= 0
}
