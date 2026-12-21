import { RuleTester } from 'eslint'
import tseslint from 'typescript-eslint'
import * as rule from '../src/rules/no-invoke-in-loop.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
  },
})

const typescript = { parser: tseslint.parser }

ruleTester.run('no-invoke-in-loop', rule, {
  invalid: [
    {
      code: `const getImplementations = async (spans) => {
  const implementations = []
  for (const span of spans) {
    const file = await Rpc.invoke('FileSystem.readFile', span.file)
    implementations.push(file.split('\\n')[span.row])
  }
  return implementations
}`,
      errors: [{ data: { name: 'Rpc.invoke' }, line: 4, messageId: 'noInvokeInLoop' }],
    },
    {
      code: `import { invoke } from '../Rpc/Rpc.ts'

export const writeFiles = async (files) => {
  for (const file of files) await invoke('Collaboration.writeFile', file.uri, file.content)
}`,
      errors: [{ data: { name: 'invoke' }, line: 4, messageId: 'noInvokeInLoop' }],
    },
    {
      code: `const invoke = (method, ...params) => rpc.invoke(method, ...params)

export const writeFiles = async (files) => {
  for (const file of files) {
    await invoke('FileSystem.writeFile', file.uri, file.content)
  }
}`,
      errors: [{ data: { name: 'invoke' }, line: 5, messageId: 'noInvokeInLoop' }],
    },
    {
      code: `export const transfer = async (ports) => {
  for (const port of ports) {
    await RendererWorker.invokeAndTransfer('Port.handle', port)
  }
}`,
      errors: [{ data: { name: 'RendererWorker.invokeAndTransfer' }, messageId: 'noInvokeInLoop' }],
    },
    {
      code: `export const transfer = async (ports) => {
  for (const port of ports) {
    await invokeAndTransfer('Port.handle', port)
  }
}`,
      errors: [{ data: { name: 'invokeAndTransfer' }, messageId: 'noInvokeInLoop' }],
    },
    {
      // typed rpc-registry method
      code: `import { RendererWorker } from '@lvce-editor/rpc-registry'

export const loadLinkedStylesheets = async (documentUri: string, hrefs: readonly string[]): Promise<readonly string[]> => {
  const css: string[] = []
  for (const href of hrefs) {
    const stylesheetUri = resolveStylesheetUri(documentUri, href)
    if (!stylesheetUri) {
      continue
    }
    try {
      const stylesheetContent = await RendererWorker.readFile(stylesheetUri)
      css.push(stylesheetContent)
    } catch (error) {
      console.error(error)
    }
  }
  return css
}`,
      errors: [{ data: { name: 'RendererWorker.readFile' }, line: 11, messageId: 'noInvokeInLoop' }],
      languageOptions: typescript,
    },
    {
      // typed rpc-registry method through a namespace import
      code: `import * as RpcRegistry from '@lvce-editor/rpc-registry'

export const readAll = async (uris) => {
  const contents = []
  for (const uri of uris) {
    contents.push(await RpcRegistry.RendererWorker.readFile(uri))
  }
  return contents
}`,
      errors: [{ data: { name: 'RpcRegistry.RendererWorker.readFile' }, messageId: 'noInvokeInLoop' }],
    },
    {
      // renamed rpc-registry import
      code: `import { RendererWorker as Worker } from '@lvce-editor/rpc-registry'

export const readAll = async (uris) => {
  const contents = []
  for (const uri of uris) {
    contents.push(await Worker.readFile(uri))
  }
  return contents
}`,
      errors: [{ data: { name: 'Worker.readFile' }, messageId: 'noInvokeInLoop' }],
    },
    {
      // `continue` keeps the loop running
      code: `export const saveState = async (widgets) => {
  const result = []
  for (const widget of widgets) {
    if (!widget.newState) {
      continue
    }
    const state = await descriptor.invoke(\`\${widget.name}.saveState\`, widget.newState.uid)
    result.push({ id: widget.id, state })
  }
  return result
}`,
      errors: [{ line: 7, messageId: 'noInvokeInLoop' }],
    },
    {
      // errors are handled per item, the loop goes on
      code: `export const saveState = async () => {
  const serialized = []
  for (const value of Object.values(RpcState.getAll())) {
    try {
      const savedState = await value.rpc.invoke('WebView.saveState', value.portId)
      serialized.push({ key: value.webViewId, value: savedState })
    } catch (error) {
      console.error(error)
    }
  }
  return serialized
}`,
      errors: [{ data: { name: 'value.rpc.invoke' }, messageId: 'noInvokeInLoop' }],
    },
    {
      code: `export const getDirents = async (uris) => {
  const result = Object.create(null)
  for (const key in uris) {
    result[key] = await FileSystemWorker.invoke('FileSystem.readDirWithFileTypes', uris[key])
  }
  return result
}`,
      errors: [{ messageId: 'noInvokeInLoop' }],
    },
    {
      code: `export const disposeAll = async (uids) => {
  for (let i = 0; i < uids.length; i++) {
    await RendererProcess.invoke('Viewlet.dispose', uids[i])
  }
}`,
      errors: [{ messageId: 'noInvokeInLoop' }],
    },
    {
      // reported once per loop
      code: `const rerenderAll = async () => {
  for (const uid of instances) {
    await PreviewWorker.invoke('Preview.rerender', uid)
    await RendererWorker.invoke('Viewlet.requestRender', uid)
  }
}`,
      errors: [{ line: 3, messageId: 'noInvokeInLoop' }],
    },
    {
      // each loop is reported
      code: `const update = async (deactivated, activated) => {
  for (const viewId of deactivated) {
    await ActivityBarWorker.invoke('ActivityBar.handleActiveViewStateChange', viewId, false)
  }
  for (const viewId of activated) {
    await ActivityBarWorker.invoke('ActivityBar.handleActiveViewStateChange', viewId, true)
  }
}`,
      errors: [
        { line: 3, messageId: 'noInvokeInLoop' },
        { line: 6, messageId: 'noInvokeInLoop' },
      ],
    },
    {
      // nested loops: the innermost loop is reported
      code: `const getUris = async (roots) => {
  const uris = []
  for (const root of roots) {
    for (const providerId of root.providerIds) {
      uris.push(await RendererWorker.invoke('ExtensionHostSourceControl.getGroups', providerId, root.uri))
    }
  }
  return uris
}`,
      errors: [{ line: 5, messageId: 'noInvokeInLoop' }],
    },
    {
      // the head of the inner loop runs once per iteration of the outer loop
      code: `const getUris = async (providerIds) => {
  const uris = []
  for (const providerId of providerIds) {
    for (const group of await RendererWorker.invoke('ExtensionHostSourceControl.getGroups', providerId)) {
      uris.push(group.uri)
    }
  }
  return uris
}`,
      errors: [{ line: 4, messageId: 'noInvokeInLoop' }],
    },
    {
      // a write-only flag does not connect the iterations
      code: `const disposeAll = async (uids) => {
  let hasError = false
  for (const uid of uids) {
    try {
      await RendererWorker.invoke('Viewlet.dispose', uid)
    } catch {
      hasError = true
    }
  }
  return hasError
}`,
      errors: [{ messageId: 'noInvokeInLoop' }],
    },
    {
      // `return` inside a callback does not leave the loop
      code: `const refresh = async (editors) => {
  for (const editor of editors) {
    const changed = update(editor, () => {
      return true
    })
    if (changed) {
      await RendererWorker.invoke('Editor.renderPending', editor.uid)
    }
  }
}`,
      errors: [{ line: 7, messageId: 'noInvokeInLoop' }],
    },
    {
      // `break` of a switch statement does not leave the loop
      code: `const run = async (events) => {
  for (const event of events) {
    switch (event.type) {
      case 'open':
        await Rpc.invoke('Main.open', event.uri)
        break
      default:
        break
    }
  }
}`,
      errors: [{ line: 5, messageId: 'noInvokeInLoop' }],
    },
    {
      // `break` of a nested loop does not leave the outer loop
      code: `const run = async (groups) => {
  for (const group of groups) {
    for (const item of group.items) {
      if (item.done) {
        break
      }
    }
    await Rpc.invoke('Group.update', group.id)
  }
}`,
      errors: [{ line: 8, messageId: 'noInvokeInLoop' }],
    },
    {
      // variables declared inside the loop do not carry over
      code: `const run = async (items) => {
  for (const item of items) {
    let uri = item.uri
    uri = normalize(uri)
    await Rpc.invoke('FileSystem.remove', uri)
  }
}`,
      errors: [{ messageId: 'noInvokeInLoop' }],
    },
    {
      code: `const run = async (items: readonly Item[]): Promise<readonly string[]> => {
  const result: string[] = []
  for (const item of items) {
    const text = (await rpc.invoke('Item.getText', item.id)) as string
    result.push(text)
  }
  return result
}`,
      errors: [{ data: { name: 'rpc.invoke' }, messageId: 'noInvokeInLoop' }],
      languageOptions: typescript,
    },
    {
      code: `const run = async (items: readonly Item[]): Promise<void> => {
  for (const item of items) {
    await (rpc.invoke('Item.update', item.id) as Promise<void>)
  }
}`,
      errors: [{ messageId: 'noInvokeInLoop' }],
      languageOptions: typescript,
    },
    {
      // top-level loop
      code: `for (const uri of uris) {
  await Rpc.invoke('FileSystem.remove', uri)
}`,
      errors: [{ messageId: 'noInvokeInLoop' }],
    },
    {
      code: `class Disposer {
  async disposeAll(uids) {
    for (const uid of uids) {
      await this.rpc.invoke('Viewlet.dispose', uid)
    }
  }
}`,
      errors: [{ data: { name: 'this.rpc.invoke' }, messageId: 'noInvokeInLoop' }],
    },
  ],
  valid: [
    // not in a loop
    `const run = async (uri) => {
  await Rpc.invoke('FileSystem.remove', uri)
}`,
    // started together
    `const run = async (uris) => {
  await Promise.all(uris.map((uri) => Rpc.invoke('FileSystem.remove', uri)))
}`,
    // not awaited in the loop
    `const run = async (uris) => {
  const promises = []
  for (const uri of uris) {
    promises.push(Rpc.invoke('FileSystem.remove', uri))
  }
  await Promise.all(promises)
}`,
    // the await belongs to the callback, not to the loop
    `const run = async (uris) => {
  const promises = []
  for (const uri of uris) {
    promises.push(
      (async () => {
        await Rpc.invoke('FileSystem.remove', uri)
      })(),
    )
  }
  await Promise.all(promises)
}`,
    `const register = (ids) => {
  for (const id of ids) {
    commandMap[id] = async (...args) => {
      return await Rpc.invoke(id, ...args)
    }
  }
}`,
    `const register = (ids) => {
  for (const id of ids) {
    handlers.push(async function () {
      await Rpc.invoke(id)
    })
  }
}`,
    `const register = (ids) => {
  for (const id of ids) {
    handlers.push({
      async run() {
        await Rpc.invoke(id)
      },
    })
  }
}`,
    // the loop head runs once
    `const run = async () => {
  const uris = []
  for (const editor of await Rpc.invoke('Editor.getAll')) {
    uris.push(editor.uri)
  }
  return uris
}`,
    // other awaited calls are not known to be RPC calls
    `const run = async (uris) => {
  for (const uri of uris) {
    await FileSystem.remove(uri)
    await wait(10)
    await Command.execute('Main.closeEditor', uri)
  }
}`,
    // a local module that happens to have the name of an rpc-registry export
    `import * as RendererWorker from '../RendererWorker/RendererWorker.ts'

const run = async (uris) => {
  for (const uri of uris) {
    await RendererWorker.readFile(uri)
  }
}`,
    // not a method of the rpc-registry export
    `import { RendererWorker } from '@lvce-editor/rpc-registry'

const run = async (rpcs) => {
  for (const rpc of rpcs) {
    await RendererWorker.registerMockRpc(rpc)
  }
}`,
    // early exit: the loop stops at the first match
    `const findMatchingEditorUid = async (editorKeys, uri) => {
  for (const editorKey of editorKeys) {
    const editorUri = await EditorWorker.invoke('Editor.getUri', Number(editorKey))
    if (editorUri === uri) {
      return Number(editorKey)
    }
  }
  return undefined
}`,
    `const queryIgnored = async (providerIds, uri) => {
  for (const providerId of providerIds) {
    try {
      const decorations = await Rpc.invoke('ExtensionHostSourceControl.getFileDecorations', providerId, [uri])
      if (decorations.some(isIgnored)) {
        return true
      }
    } catch {
      // ignore
    }
  }
  return false
}`,
    `const run = async (uris) => {
  for (const uri of uris) {
    const exists = await Rpc.invoke('FileSystem.exists', uri)
    if (!exists) {
      break
    }
  }
}`,
    `const run = async (uris) => {
  for (const uri of uris) {
    const content = await Rpc.invoke('FileSystem.readFile', uri)
    if (!content) {
      throw new Error(\`Expected \${uri} to have content\`)
    }
  }
}`,
    `const run = async (uris) => {
  for (const uri of uris) {
    try {
      await Rpc.invoke('FileSystem.remove', uri)
    } catch (error) {
      throw new VError(error, \`Failed to remove \${uri}\`)
    }
  }
}`,
    // early exit before the call
    `const run = async (state, commands) => {
  for (const [prefix, command] of commands) {
    if (state.name.startsWith(prefix)) {
      await RendererWorker.invoke(command, state.name.slice(prefix.length))
      return loadContent(state)
    }
  }
  return state
}`,
    // labeled jump
    `const run = async (groups) => {
  outer: for (const group of groups) {
    for (const item of group.items) {
      const done = await Rpc.invoke('Item.isDone', item.id)
      if (done) {
        continue outer
      }
    }
  }
}`,
    `const run = async (groups) => {
  outer: for (const group of groups) {
    for (const item of group.items) {
      const done = await Rpc.invoke('Item.isDone', item.id)
      if (done) {
        break outer
      }
    }
  }
}`,
    // retry with a counter
    `const invokeWithRetry = async (method) => {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await Rpc.invoke(method)
    } catch (error) {
      await wait(attempt * 100)
    }
  }
  throw new Error('failed')
}`,
    // polling
    `const waitForOpenRequest = async (ipc) => {
  while (true) {
    const value = await JsonRpc.invoke(ipc, 'RemoteCli.waitForOpenRequest')
    await handle(value)
  }
}`,
    `const waitForIdle = async () => {
  for (;;) {
    const state = await Rpc.invoke('Progress.getState')
    if (state.status === 'idle') {
      return state
    }
    await wait(100)
  }
}`,
    `const refresh = async (request) => {
  while (request.pending) {
    const snapshot = request.pending
    request.pending = undefined
    await RendererWorker.invoke('Editor.renderPending', snapshot.uid)
  }
}`,
    `const getAll = async () => {
  const all = []
  let cursor
  do {
    const page = await db.invoke('getPage', cursor)
    all.push(...page.items)
    cursor = page.next
  } while (cursor)
  return all
}`,
    `const drain = async (queue) => {
  while (queue.length > 0) {
    await Rpc.invoke('Queue.handle', queue.shift())
  }
}`,
    // polling with a condition on the result
    `export const shouldHaveUri = async (expectedUri) => {
  let actualUri = await RendererWorker.invoke('GetActiveEditor.getActiveUri')
  for (let attempt = 1; actualUri !== expectedUri && attempt < maxAttempts; attempt++) {
    await wait(delay)
    actualUri = await RendererWorker.invoke('GetActiveEditor.getActiveUri')
  }
  return actualUri
}`,
    // one iteration feeds the next
    `const applyActions = async (initialState, actions) => {
  let state = initialState
  for (const action of actions) {
    state = await Rpc.invoke('Reducer.apply', state, action)
  }
  return state
}`,
    `const writeChunks = async (uri, chunks) => {
  let offset = 0
  for (const chunk of chunks) {
    await Rpc.invoke('FileSystem.writeAt', uri, offset, chunk)
    offset += chunk.length
  }
}`,
    `const replay = async (events) => {
  let now = 0
  for (const event of events) {
    await Timeout.sleep(event.timestamp - now)
    await invoke(event)
    now = event.timestamp
  }
}`,
    `const applyWorkspaceEdit = async (editor, editsByUri) => {
  let currentEditor = editor
  for (const [uri, edits] of editsByUri) {
    const openEditor = getOpenEditor(currentEditor, uri)
    if (openEditor) {
      currentEditor = await schedule(openEditor, edits)
      continue
    }
    await Rpc.invoke('FileSystem.writeFile', uri, edits)
  }
  return currentEditor
}`,
    `const run = async (uris) => {
  let count = 0
  for (const uri of uris) {
    await Rpc.invoke('FileSystem.remove', uri)
    count++
  }
  return count
}`,
    `const run = async (items) => {
  let item
  for (item of items) {
    await Rpc.invoke('Item.update', item)
  }
}`,
    // the same call is repeated: the loop variable is not used
    `export const measureLatency = async () => {
  const start = performance.now()
  for (let i = 0; i < messageCount; i++) {
    await ExtensionManagementWorker.invoke('Extensions.handleData')
  }
  return (performance.now() - start) / messageCount
}`,
    `const repeat = async (items) => {
  for (const _ of items) {
    await RendererWorker.invoke('TitleBar.focusNext')
  }
}`,
    // a callback that happens to be named invoke
    `const repeat = async (times, invoke) => {
  for (const index of Array(times).keys()) {
    await invoke(index)
  }
}`,
    `const repeat = async (items, { invoke }) => {
  for (const item of items) {
    await invoke(item)
  }
}`,
    // reverse order was chosen on purpose
    `const disposeApplication = async (uids) => {
  for (const uid of [...uids].reverse()) {
    await RendererProcess.invoke('Viewlet.dispose', uid)
  }
}`,
    `const disposeApplication = async (uids) => {
  for (const uid of uids.toReversed()) {
    await RendererProcess.invoke('Viewlet.dispose', uid)
  }
}`,
    `const disposeApplication = async (uids) => {
  for (let i = uids.length - 1; i >= 0; i--) {
    await RendererProcess.invoke('Viewlet.dispose', uids[i])
  }
}`,
    `const disposeApplication = async (uids) => {
  for (let i = uids.length - 1; i >= 0; i -= 1) {
    await RendererProcess.invoke('Viewlet.dispose', uids[i])
  }
}`,
    // for await
    `const run = async (stream) => {
  for await (const chunk of stream) {
    await Rpc.invoke('Terminal.write', chunk)
  }
}`,
    // the nearest loop is a polling loop
    `const run = async (uids) => {
  for (const uid of uids) {
    while (isPending(uid)) {
      await Rpc.invoke('Viewlet.poll', uid)
    }
  }
}`,
    {
      code: `import { RendererWorker } from '@lvce-editor/rpc-registry'

export const findFirst = async (uris: readonly string[]): Promise<string | undefined> => {
  for (const uri of uris) {
    const content = (await RendererWorker.readFile(uri)) as string
    if (content) {
      return content
    }
  }
  return undefined
}`,
      languageOptions: typescript,
    },
  ],
})
