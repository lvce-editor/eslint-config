export const closeButton = {
  ariaLabel: 'Close Settings',
  childCount: 0,
  className: ClassNames.Button,
  name: 'close',
  onClick: DomEventListenerFunctions.HandleClose,
  type: VirtualDomElements.Button,
}

export const reloadButton = {
  ariaLabel: UiStrings.Reload,
  childCount: 0,
  className: ClassNames.Button,
  name: 'reload',
  onClick: DomEventListenerFunctions.HandleReload,
  type: VirtualDomElements.Button,
}
