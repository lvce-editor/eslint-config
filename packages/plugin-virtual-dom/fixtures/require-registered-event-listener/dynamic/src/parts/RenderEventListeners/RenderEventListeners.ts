import * as DomEventListenerFunctions from '../DomEventListenerFunctions/DomEventListenerFunctions.ts'

const toEventListener = (name: number) => {
  return {
    name,
    params: ['handleEvent', name],
  }
}

export const renderEventListeners = (names: readonly number[]) => {
  return [
    {
      name: DomEventListenerFunctions.HandleClick,
      params: ['handleClick'],
    },
    ...names.map(toEventListener),
  ]
}
