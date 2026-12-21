import type { ListState } from '../ListState/ListState.ts'

export const removeItem = (state: ListState, item: string): ListState => {
  const index = state.items.indexOf(item)
  if (!index) {
    return state
  }
  return {
    ...state,
    items: state.items.toSpliced(index, 1),
  }
}

export const removeItemFixed = (state: ListState, item: string): ListState => {
  const index = state.items.indexOf(item)
  if (index === -1) {
    return state
  }
  return {
    ...state,
    items: state.items.toSpliced(index, 1),
  }
}

export const hasItem = (state: ListState, item: string): boolean => {
  return state.items.includes(item) && state.items.length > 0
}
