interface Ipc {
  readonly send: (message: unknown) => void
}

export const sendData = (ipc: Ipc, id: number, data: string): void => {
  ipc.send({
    jsonrpc: '2.0',
    method: 'Viewlet.send',
    params: [id, 'handleData', data],
  })
}

export const initializeLanguageServer = (ipc: Ipc): void => {
  ipc.send({
    jsonrpc: '2.0',
    method: 'initialize',
    params: {},
  })
}
