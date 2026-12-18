import { RuleTester } from 'eslint'
import tseslint from 'typescript-eslint'
import * as rule from '../src/rules/no-stale-state-after-await.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 'latest',
    parser: tseslint.parser,
    sourceType: 'module',
  },
})

ruleTester.run('no-stale-state-after-await', rule, {
  invalid: [
    {
      code: `
export const handleClick = async (state: State, index: number): Promise<State> => {
  const data = await RendererWorker.invoke('Data.get', index)
  return { ...state, data }
}
`,
      errors: [
        {
          column: 12,
          data: { name: 'state' },
          endColumn: 20,
          endLine: 4,
          line: 4,
          messageId: 'noStaleStateAfterAwait',
        },
      ],
    },
    {
      code: `
export async function refresh(state) {
  const items = await getItems()
  return {
    ...state,
    items,
  }
}
`,
      errors: [{ line: 5, messageId: 'noStaleStateAfterAwait' }],
    },
    {
      code: `
export const refresh = async (s: ExplorerState): Promise<ExplorerState> => {
  const items = await getItems(s.root)
  return { ...s, items }
}
`,
      errors: [{ data: { name: 's' }, messageId: 'noStaleStateAfterAwait' }],
    },
    {
      code: `
export const refresh = async (s: Types.ExplorerState) => {
  const items = await getItems()
  return { ...s, items }
}
`,
      errors: [{ messageId: 'noStaleStateAfterAwait' }],
    },
    {
      code: `
export const handleInput = async (oldState, value) => {
  const height = await getHeight(value)
  return { ...oldState, height, value }
}
`,
      errors: [{ data: { name: 'oldState' }, messageId: 'noStaleStateAfterAwait' }],
    },
    {
      code: `
export const handleInput = async (newState, value) => {
  const height = await getHeight(value)
  return { ...newState, height }
}
`,
      errors: [{ data: { name: 'newState' }, messageId: 'noStaleStateAfterAwait' }],
    },
    {
      code: `
export const focusIndex = async (state, index) => {
  if (index < 0) {
    const icons = await getIcons()
    return { ...state, icons }
  }
  return { ...state, focusedIndex: index }
}
`,
      errors: [
        { line: 5, messageId: 'noStaleStateAfterAwait' },
        { line: 7, messageId: 'noStaleStateAfterAwait' },
      ],
    },
    {
      code: `
export const refresh = async (state) => {
  const first = { ...state, loading: true }
  const items = await getItems()
  const next = { ...state, items }
  return { ...state, ...next }
}
`,
      errors: [
        { line: 5, messageId: 'noStaleStateAfterAwait' },
        { line: 6, messageId: 'noStaleStateAfterAwait' },
      ],
    },
    {
      code: `
export const refresh = async (state) => {
  return { ...state, items: await getItems() }
}
`,
      errors: [{ line: 3, messageId: 'noStaleStateAfterAwait' }],
    },
    {
      code: `
export const refresh = async (state) => {
  for await (const item of getItems()) {
    return { ...state, item }
  }
  return state
}
`,
      errors: [{ line: 4, messageId: 'noStaleStateAfterAwait' }],
    },
    {
      code: `
export const refresh = async function (state) {
  await save()
  return { ...state, saved: true }
}
`,
      errors: [{ messageId: 'noStaleStateAfterAwait' }],
    },
    {
      code: `
export const loadContent = async (state) => {
  const items = await getItems()
  return { ...state, items }
}
`,
      errors: [{ messageId: 'noStaleStateAfterAwait' }],
      options: [{ ignoreFunctions: [] }],
    },
    {
      code: `
export const loadContent2 = async (state) => {
  const items = await getItems()
  return { ...state, items }
}
`,
      errors: [{ messageId: 'noStaleStateAfterAwait' }],
      options: [{ ignoreFunctions: [] }],
    },
    {
      code: `
export const loadContentLater = async (state) => {
  const items = await getItems()
  return { ...state, items }
}
`,
      errors: [{ messageId: 'noStaleStateAfterAwait' }],
    },
    {
      code: `
export const handleWorkspaceChange = async (state) => {
  const items = await getItems()
  return { ...state, items }
}
`,
      errors: [{ messageId: 'noStaleStateAfterAwait' }],
      options: [{ ignoreFunctions: ['HandleWorkspaceChange'] }],
    },
    {
      code: `
const getItemsState = async (state) => {
  const items = await getItems()
  return { ...state, items }
}

export const refresh = (state) => getItemsState(state)
`,
      errors: [{ messageId: 'noStaleStateAfterAwait' }],
    },
  ],
  valid: [
    `
export const handleClick = async (state, index) => {
  const next = { ...state, focusedIndex: index }
  await RendererWorker.invoke('Focus.set', index)
  return next
}
`,
    `
export const handleClick = (state, data) => {
  return { ...state, data }
}
`,
    `
export const handleClick = async (state, data) => {
  return { ...state, data }
}
`,
    `
export const handleClick = async (state) => {
  await save()
  return [1, 2].map((index) => ({ ...state, index }))
}
`,
    `
export const handleClick = async (state) => {
  const run = async () => {
    await save()
  }
  void run()
  return { ...state, saving: true }
}
`,
    `
export const loadContent = async (state) => {
  const items = await getItems()
  return { ...state, items }
}
`,
    `
const loadContentInternal = async (state) => {
  const items = await getItems()
  return { ...state, items }
}

export const loadContent = (state) => loadContentInternal(state)
`,
    `
export const loadContent2 = async (state: TitleBarMenuBarState): Promise<TitleBarMenuBarState> => {
  const { labelFontWeight, platform, titleBarStyleCustom } = state
  const workspaceUri = await getWorkspaceUri()
  const titleBarEntries = await MenuEntriesTitleBar.getMenuEntries(platform, workspaceUri)
  const title = getTitle(workspaceUri, state.titleTemplate, state.applicationName)
  const [withWidths, titleWidth] = await Promise.all([
    AddWidths.addWidths(titleBarEntries, labelFontWeight),
    measureTitleWidth(title, labelFontWeight),
  ])
  if (!titleBarStyleCustom && platform === PlatformType.Electron) {
    return hydrate(state)
  }
  return {
    ...state,
    title,
    titleBarEntries: withWidths,
    titleWidth,
  }
}
`,
    `
const loadContentInternal = async (state) => {
  const items = await getItems()
  return { ...state, items }
}

export const loadContent2 = (state) => loadContentInternal(state)
`,
    {
      code: `
export const restore2 = async (state) => {
  const items = await getItems()
  return { ...state, items }
}
`,
      options: [{ ignoreFunctions: ['restore'] }],
    },
    {
      code: `
export const restore = async (state) => {
  const items = await getItems()
  return { ...state, items }
}
`,
      options: [{ ignoreFunctions: ['restore'] }],
    },
    `
export const handleClick = async (context: AsyncCommandContext<State>) => {
  const data = await RendererWorker.invoke('Data.get')
  await context.updateState((state) => ({ ...state, data }))
}
`,
    `
export const handleClick = async (state, uid) => {
  const data = await RendererWorker.invoke('Data.get')
  const latest = States.get(uid).newState
  return { ...latest, data }
}
`,
    `
export const handleClick = async (state) => {
  await save()
  state = States.get(state.uid).newState
  return { ...state, saved: true }
}
`,
    `
export const handleClick = async (state) => {
  await save()
  {
    const state = getLatestState()
    return { ...state, saved: true }
  }
}
`,
    `
export const handleClick = async (state) => {
  await save()
  return [...state.items]
}
`,
    `
export const handleClick = async (state) => {
  await save()
  return { ...state.layout, saved: true }
}
`,
    `
export const handleClick = async (options: Options) => {
  await save()
  return { ...options, saved: true }
}
`,
    `
export const handleClick = async (value, state) => {
  await save()
  return { ...state, value }
}
`,
    `
export const handleClick = async (map: StateMap) => {
  await save()
  return { ...map }
}
`,
    `
export const handleClick = async ({ uid }: State) => {
  await save()
  return { uid }
}
`,
  ],
})
