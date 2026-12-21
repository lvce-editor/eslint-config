import { HandleWheel } from '../DomEventListenerFunctions/DomEventListenerFunctions.js'

export const wheelEventListener = {
  name: HandleWheel,
  params: ['handleWheel', 'event.deltaMode', 'event.deltaY'],
  passive: true,
}
