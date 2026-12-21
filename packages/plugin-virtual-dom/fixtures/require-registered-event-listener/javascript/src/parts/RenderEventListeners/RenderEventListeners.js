import * as DomEventListenerFunctions from '../DomEventListenerFunctions/DomEventListenerFunctions.js'

export const renderEventListeners = () => {
  return [
    {
      name: DomEventListenerFunctions.HandleClick,
      params: ['handleClick'],
    },
    {
      name: DomEventListenerFunctions.HandleKeyDown,
      params: ['handleKeyDown', 'event.key'],
    },
  ]
}
