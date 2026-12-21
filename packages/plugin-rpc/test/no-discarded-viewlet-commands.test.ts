import { RuleTester } from 'eslint'
import tseslint from 'typescript-eslint'
import * as rule from '../src/rules/no-discarded-viewlet-commands.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 'latest',
    parser: tseslint.parser,
    sourceType: 'module',
  },
})

ruleTester.run('no-discarded-viewlet-commands', rule, {
  invalid: [
    {
      // panel-worker Resize.ts before the fix
      code: `import { RendererWorker } from '@lvce-editor/rpc-registry'
import type { PanelState } from '../PanelState/PanelState.ts'
import * as GetContentDimensions from '../GetContentDimensions/GetContentDimensions.ts'
import * as PanelViewType from '../PanelViewType/PanelViewType.ts'

export const resize = async (state: PanelState, dimensions: any): Promise<PanelState> => {
  const newState = { ...state, ...dimensions }
  const { childUid, viewType } = newState
  if (PanelViewType.isSideBar(viewType)) {
    if (childUid > 0) {
      await RendererWorker.resizeViewlet(childUid, GetContentDimensions.getContentDimensions(newState))
    }
    return newState
  }
  await RendererWorker.resizeViewlet(childUid, dimensions)
  return newState
}
`,
      errors: [
        {
          column: 13,
          data: { name: 'RendererWorker.resizeViewlet' },
          endColumn: 104,
          line: 11,
          messageId: 'noDiscardedViewletCommands',
        },
        {
          column: 9,
          data: { name: 'RendererWorker.resizeViewlet' },
          line: 15,
          messageId: 'noDiscardedViewletCommands',
        },
      ],
    },
    {
      // main-area-worker SplitEditorGroupAndResize.ts before the fix, with the local function configured
      code: `import { handleResize } from '../HandleResize/HandleResize.ts'

export const splitEditorGroupAndResize = async (state, split, groupId) => {
  const newState = split(state, groupId)
  if (newState === state) {
    return state
  }
  await handleResize(newState, newState)
  return newState
}
`,
      errors: [{ data: { name: 'handleResize' }, line: 8, messageId: 'noDiscardedViewletCommands' }],
      options: [{ functions: ['handleResize'] }],
    },
    {
      code: `import * as HandleResize from '../HandleResize/HandleResize.ts'

export const resize = async (state) => {
  await HandleResize.handleResize(state, state)
}
`,
      errors: [{ data: { name: 'handleResize' }, messageId: 'noDiscardedViewletCommands' }],
      options: [{ functions: ['handleResize'] }],
    },
    {
      code: `import { RendererWorker } from '@lvce-editor/rpc-registry'

export const resize = async (uid, dimensions) => {
  await RendererWorker.invoke('Viewlet.resize', uid, dimensions)
}
`,
      errors: [{ data: { name: "RendererWorker.invoke('Viewlet.resize')" }, messageId: 'noDiscardedViewletCommands' }],
    },
    {
      code: `import { RendererWorker } from '@lvce-editor/rpc-registry'

export const hide = async (uid) => {
  await RendererWorker.invoke('Viewlet.hide', uid)
}
`,
      errors: [{ data: { name: "RendererWorker.invoke('Viewlet.hide')" }, messageId: 'noDiscardedViewletCommands' }],
    },
    {
      // deferDom: the renderer worker returns the dom commands instead of applying them
      code: `import { RendererWorker } from '@lvce-editor/rpc-registry'

export const disposeViewlet = async (uid) => {
  await RendererWorker.invoke('Viewlet.dispose', uid, true)
}
`,
      errors: [{ data: { name: "RendererWorker.invoke('Viewlet.dispose')" }, messageId: 'noDiscardedViewletCommands' }],
    },
    {
      code: `import { RendererWorker } from '@lvce-editor/rpc-registry'

export const resize = (uid, dimensions) => {
  RendererWorker.resizeViewlet(uid, dimensions)
}
`,
      errors: [{ messageId: 'noDiscardedViewletCommands' }],
    },
    {
      code: `import { RendererWorker } from '@lvce-editor/rpc-registry'

export const resize = (uid, dimensions) => {
  void RendererWorker.resizeViewlet(uid, dimensions)
}
`,
      errors: [{ messageId: 'noDiscardedViewletCommands' }],
    },
    {
      code: `import { RendererWorker } from '@lvce-editor/rpc-registry'

export const resize = async (uid: number, dimensions: unknown): Promise<void> => {
  ;(await RendererWorker.resizeViewlet(uid, dimensions)) as readonly unknown[]
}
`,
      errors: [{ messageId: 'noDiscardedViewletCommands' }],
    },
    {
      code: `import * as RpcRegistry from '@lvce-editor/rpc-registry'

export const resize = async (uid, dimensions) => {
  await RpcRegistry.RendererWorker.resizeViewlet(uid, dimensions)
}
`,
      errors: [{ messageId: 'noDiscardedViewletCommands' }],
    },
    {
      code: `import * as RendererWorker from '../RendererWorker/RendererWorker.ts'

export const resize = async (uid, dimensions) => {
  await RendererWorker.invoke('Viewlet.resize', uid, dimensions)
}
`,
      errors: [{ messageId: 'noDiscardedViewletCommands' }],
    },
    {
      code: `import { invoke, resizeViewlet } from '../RendererWorker/RendererWorker.ts'

export const resize = async (uid, dimensions) => {
  await invoke('Viewlet.resize', uid, dimensions)
  await resizeViewlet(uid, dimensions)
}
`,
      errors: [
        { data: { name: "invoke('Viewlet.resize')" }, line: 4, messageId: 'noDiscardedViewletCommands' },
        { data: { name: 'resizeViewlet' }, line: 5, messageId: 'noDiscardedViewletCommands' },
      ],
    },
    {
      code: `import { RendererWorker } from '@lvce-editor/rpc-registry'

export const resizeAll = async (a, b, dimensions) => {
  await Promise.all([RendererWorker.resizeViewlet(a, dimensions), RendererWorker.resizeViewlet(b, dimensions)])
}
`,
      errors: [{ messageId: 'noDiscardedViewletCommands' }, { messageId: 'noDiscardedViewletCommands' }],
    },
    {
      code: `import { RendererWorker } from '@lvce-editor/rpc-registry'

export const resize = async (uid, dimensions) => {
  await RendererWorker.invoke('Layout.resizeChild', uid, dimensions)
  await RendererWorker.resizeChild(uid, dimensions)
}
`,
      errors: [
        { data: { name: "RendererWorker.invoke('Layout.resizeChild')" }, messageId: 'noDiscardedViewletCommands' },
        { data: { name: 'RendererWorker.resizeChild' }, messageId: 'noDiscardedViewletCommands' },
      ],
      options: [{ commands: ['Layout.resizeChild'], methods: ['resizeChild'] }],
    },
  ],
  valid: [
    // panel-worker Resize.ts after the fix
    `import { RendererWorker } from '@lvce-editor/rpc-registry'
import type { PanelState } from '../PanelState/PanelState.ts'
import { applyViewletCommands } from '../ApplyViewletCommands/ApplyViewletCommands.ts'
import * as GetContentDimensions from '../GetContentDimensions/GetContentDimensions.ts'
import * as PanelViewType from '../PanelViewType/PanelViewType.ts'

export const resize = async (state: PanelState, dimensions: any): Promise<PanelState> => {
  const newState = { ...state, ...dimensions }
  const { childUid, viewType } = newState
  if (PanelViewType.isSideBar(viewType)) {
    if (childUid > 0) {
      const commands = await RendererWorker.resizeViewlet(childUid, GetContentDimensions.getContentDimensions(newState))
      await applyViewletCommands(commands)
    }
    return newState
  }
  const commands = await RendererWorker.resizeViewlet(childUid, dimensions)
  await applyViewletCommands(commands)
  return newState
}
`,
    // main-area-worker after the fix
    {
      code: `import { handleResize } from '../HandleResize/HandleResize.ts'
import { withPendingEditorRenderCommands } from '../WithPendingEditorRenderCommands/WithPendingEditorRenderCommands.ts'

export const splitEditorGroupAndResize = async (state, split, groupId) => {
  const newState = split(state, groupId)
  if (newState === state) {
    return state
  }
  const commands = await handleResize(newState, newState)
  return withPendingEditorRenderCommands(newState, commands)
}
`,
      options: [{ functions: ['handleResize'] }],
    },
    // main-area-worker ResizeChangedEditorGroups.ts
    `import { RendererWorker } from '@lvce-editor/rpc-registry'

const resizeEditor = async (editorUid: number, bounds: Bounds): Promise<readonly RenderCommand[]> => {
  try {
    return (await RendererWorker.resizeViewlet(editorUid, bounds)) as readonly RenderCommand[]
  } catch {
    return []
  }
}

export const resizeAll = async (editorUids: readonly number[], bounds: Bounds): Promise<readonly RenderCommand[]> => {
  const resizePromises: Promise<readonly RenderCommand[]>[] = []
  for (const editorUid of editorUids) {
    resizePromises.push(resizeEditor(editorUid, bounds))
  }
  const resizeCommands = await Promise.all(resizePromises)
  return resizeCommands.flat()
}
`,
    // local functions are only checked when configured
    `import { handleResize } from '../HandleResize/HandleResize.ts'

export const resize = async (state) => {
  await handleResize(state, state)
}
`,
    `import { RendererWorker } from '@lvce-editor/rpc-registry'

export const resize = (uid, dimensions) => RendererWorker.resizeViewlet(uid, dimensions)
`,
    `import { RendererWorker } from '@lvce-editor/rpc-registry'

export const resize = async (uid, dimensions) => {
  await RendererWorker.invoke('Viewlet.applyCommands', await RendererWorker.resizeViewlet(uid, dimensions))
}
`,
    `import { RendererWorker } from '@lvce-editor/rpc-registry'

export const resizeAll = async (a, b, dimensions) => {
  const [first, second] = await Promise.all([RendererWorker.resizeViewlet(a, dimensions), RendererWorker.resizeViewlet(b, dimensions)])
  return [...first, ...second]
}
`,
    `import { RendererWorker } from '@lvce-editor/rpc-registry'

export const resize = (uid, dimensions) => {
  state.pending = RendererWorker.resizeViewlet(uid, dimensions)
}
`,
    // the result is passed on
    `import { RendererWorker } from '@lvce-editor/rpc-registry'

export const resize = async (uid, dimensions) => {
  await RendererWorker.resizeViewlet(uid, dimensions).then(applyViewletCommands)
}
`,
    // without deferDom the renderer worker applies the dom commands itself and returns nothing
    `import { RendererWorker } from '@lvce-editor/rpc-registry'

export const dispose = async (uid) => {
  await RendererWorker.invoke('Viewlet.dispose', uid)
  await RendererWorker.invoke('Viewlet.dispose', uid, false)
  await RendererWorker.disposeEditor(uid)
}
`,
    // commands that do not return render commands
    `import { RendererWorker } from '@lvce-editor/rpc-registry'

export const render = async (uid, commands) => {
  await RendererWorker.invoke('Viewlet.requestRender', uid)
  await RendererWorker.invoke('Viewlet.applyCommands', commands)
  await RendererWorker.invoke(command, uid)
  await RendererWorker.setFocus(uid)
}
`,
    // the renderer process commands of the same name return nothing
    `import { RendererProcess } from '@lvce-editor/rpc-registry'

export const dispose = async (uid, dimensions) => {
  await RendererProcess.invoke('Viewlet.dispose', uid, true)
  await RendererProcess.invoke('Viewlet.resize', uid, dimensions)
}
`,
    // invoke of another rpc
    `import { invoke } from '../EditorWorker/EditorWorker.ts'

export const resize = async (uid, dimensions) => {
  await invoke('Viewlet.resize', uid, dimensions)
}
`,
    `const invoke = async (method, ...params) => {}
const resizeViewlet = async (uid, dimensions) => {}

export const resize = async (uid, dimensions) => {
  await invoke('Viewlet.resize', uid, dimensions)
  await resizeViewlet(uid, dimensions)
}
`,
    // mock rpc command maps are not calls
    `import { RendererWorker } from '@lvce-editor/rpc-registry'

using mockRpc = RendererWorker.registerMockRpc({
  'Viewlet.resize': async () => [],
})
`,
  ],
})
