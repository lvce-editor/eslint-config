import * as DomEventListenerFunctions from '../DomEventListenerFunctions/DomEventListenerFunctions.ts'

interface DomEventListener {
  readonly name: number | string
  readonly params: readonly (number | string)[]
  readonly preventDefault?: boolean
  readonly trackPointerEvents?: readonly (number | string)[]
}

export const renderEventListeners = (): readonly DomEventListener[] => {
  return [
    {
      name: DomEventListenerFunctions.HandleClick,
      params: ['handleClick', 'event.clientX', 'event.clientY'],
    },
    {
      name: DomEventListenerFunctions.HandlePointerDown,
      params: ['handlePointerDown', 'event.clientX', 'event.clientY'],
      preventDefault: true,
      trackPointerEvents: [DomEventListenerFunctions.HandlePointerMove, DomEventListenerFunctions.HandlePointerUp],
    },
    {
      name: DomEventListenerFunctions.HandlePointerMove,
      params: ['handlePointerMove', 'event.clientX', 'event.clientY'],
    },
    {
      name: DomEventListenerFunctions.HandleBlur,
      params: ['handleBlur'],
    },
    {
      name: DomEventListenerFunctions.HandleInput,
      params: ['handleInput', 'event.target.value'],
    },
  ]
}
