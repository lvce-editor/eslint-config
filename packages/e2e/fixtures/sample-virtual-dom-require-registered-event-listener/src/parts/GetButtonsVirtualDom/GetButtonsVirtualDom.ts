import * as DomEventListenerFunctions from '../DomEventListenerFunctions/DomEventListenerFunctions.ts'

declare const VirtualDomElements: {
  readonly Button: number
}

declare const ClassNames: {
  readonly Button: string
}

interface VirtualDomNode {
  readonly childCount: number
  readonly className: string
  readonly name: string
  readonly onClick: number
  readonly type: number
}

export const getButtonsVirtualDom = (openName: string, closeName: string): readonly VirtualDomNode[] => {
  return [
    {
      childCount: 0,
      className: ClassNames.Button,
      name: openName,
      onClick: DomEventListenerFunctions.HandleClick,
      type: VirtualDomElements.Button,
    },
    {
      childCount: 0,
      className: ClassNames.Button,
      name: closeName,
      onClick: DomEventListenerFunctions.HandleClose,
      type: VirtualDomElements.Button,
    },
  ]
}
