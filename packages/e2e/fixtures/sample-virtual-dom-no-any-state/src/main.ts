interface ExplorerState {
  readonly deltaY: number
  readonly focusedIndex: number
}

const isObject = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null
}

export const focusNext = (state: any): any => {
  const { focusedIndex } = state
  return {
    ...state,
    focusedIndex: focusedIndex + 1,
  }
}

export const isEqual = (oldState: any, newState: any): boolean => {
  return oldState.focusedIndex === newState.focusedIndex
}

export const loadContent = (state: ExplorerState, savedState: any): ExplorerState => {
  return {
    ...state,
    deltaY: savedState.deltaY,
  }
}

export const focusPrevious = (state: ExplorerState): ExplorerState => {
  const { focusedIndex } = state
  return {
    ...state,
    focusedIndex: focusedIndex - 1,
  }
}

export const restoreDeltaY = (state: ExplorerState, savedState: unknown): ExplorerState => {
  if (!isObject(savedState) || typeof savedState.deltaY !== 'number') {
    return state
  }
  return {
    ...state,
    deltaY: savedState.deltaY,
  }
}

export const getNames = (editors: readonly any[]): readonly string[] => {
  return editors.map((editor: any) => editor.name)
}
