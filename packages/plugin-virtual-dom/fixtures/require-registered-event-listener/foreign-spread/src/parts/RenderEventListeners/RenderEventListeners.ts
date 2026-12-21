import { getScrollBarEventListeners } from '@lvce-editor/scroll-bar'
import * as DomEventListenerFunctions from '../DomEventListenerFunctions/DomEventListenerFunctions.ts'

export const renderEventListeners = () => {
  return [
    {
      name: DomEventListenerFunctions.HandleClick,
      params: ['handleClick'],
    },
    ...getScrollBarEventListeners(DomEventListenerFunctions.HandleScrollBarPointerDown),
  ]
}
