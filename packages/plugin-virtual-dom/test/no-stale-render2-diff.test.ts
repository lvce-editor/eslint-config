import { RuleTester } from 'eslint'
import tseslint from 'typescript-eslint'
import * as rule from '../src/rules/no-stale-render2-diff.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 'latest',
    parser: tseslint.parser,
    sourceType: 'module',
  },
})

ruleTester.run('no-stale-render2-diff', rule, {
  invalid: [
    {
      // activity-bar-worker before lvce-editor/activity-bar-worker#564
      code: `
export const render2 = (uid: number, diffResult: readonly number[]): readonly any[] | Promise<readonly any[]> => {
  const { newState, oldState } = ActivityBarStates.get(uid)
  ActivityBarStates.set(uid, newState, newState)
  const commands = ApplyRender.applyRender(oldState, newState, diffResult)
  if (!RendererProcess.isConnected()) {
    return commands
  }
  return renderDirect(uid, commands)
}
`,
      errors: [
        {
          column: 3,
          data: { parameter: 'diffResult', set: 'ActivityBarStates.set(uid, newState, newState)', state: 'newState' },
          endColumn: 49,
          line: 4,
          messageId: 'noStaleRender2Diff',
        },
      ],
    },
    {
      code: `
export const render2 = (uid, diffResult) => {
  const { newState, oldState } = FindWidgetStates.get(uid)
  FindWidgetStates.set(uid, newState, newState)
  const commands = ApplyRender.applyRender(oldState, newState, diffResult)
  return commands
}
`,
      errors: [{ messageId: 'noStaleRender2Diff' }],
    },
    {
      code: `
export const render2 = async (uid, diffResult) => {
  const { oldState, scheduledState } = ProcessExplorerStates.get(uid)
  ProcessExplorerStates.set(uid, scheduledState, scheduledState)
  return ApplyRender.applyRender(oldState, scheduledState, diffResult)
}
`,
      errors: [
        {
          data: { parameter: 'diffResult', set: 'ProcessExplorerStates.set(uid, scheduledState, scheduledState)', state: 'scheduledState' },
          messageId: 'noStaleRender2Diff',
        },
      ],
    },
    {
      code: `
export function render2(uid, diffResult) {
  const { newState, oldState } = States.get(uid)
  States.set(uid, newState, newState)
  return ApplyRender.applyRender(oldState, newState, diffResult)
}
`,
      errors: [{ messageId: 'noStaleRender2Diff' }],
    },
    {
      code: `
export const render2 = (uid, diffTypes) => {
  const { newState, oldState } = OutlineStates.get(uid)
  const renderedState = { ...newState, domRendered: true }
  OutlineStates.set(uid, renderedState, renderedState)
  return diffTypes.map((diffType) => getRenderer(diffType)(oldState, newState))
}
`,
      errors: [
        {
          data: { parameter: 'diffTypes', set: 'OutlineStates.set(uid, renderedState, renderedState)', state: 'renderedState' },
          messageId: 'noStaleRender2Diff',
        },
      ],
    },
    {
      code: `
export const render2 = (id, diffResult) => {
  const { newState } = TestRunnerStates.get(id)
  TestRunnerStates.set(id, newState, newState)
  if (diffResult.length === 0) {
    return []
  }
  return [[ViewletCommand.SetDom2, id, getTestRunnerVirtualDom(newState.testFiles)]]
}
`,
      errors: [{ messageId: 'noStaleRender2Diff' }],
    },
    {
      code: `
export const render2 = (uid, diffResult) => {
  const { newState, oldState } = BrowserViewStates.get(uid)
  BrowserViewStates.set(uid, newState, newState)
  const commands = []
  for (const index of diffResult) {
    commands.push(...BrowserRenderers.renderers[index].apply(oldState, newState))
  }
  return commands
}
`,
      errors: [{ messageId: 'noStaleRender2Diff' }],
    },
    {
      code: `
const getCommands = (oldState, newState, diffResult) => {
  return ApplyRender.applyRender(oldState, newState, diffResult)
}

export const render2 = (uid, diffResult) => {
  const { newState, oldState } = States.get(uid)
  States.set(uid, newState, newState)
  return getCommands(oldState, newState, diffResult)
}
`,
      errors: [{ messageId: 'noStaleRender2Diff' }],
    },
    {
      // diffing virtual dom trees does not recompute the state diff
      code: `
export const render2 = (uid, diffResult) => {
  const { oldState, scheduledState } = States.get(uid)
  States.set(uid, scheduledState, scheduledState)
  if (diffResult.length === 0) {
    return []
  }
  return [['Viewlet.setPatches', uid, diffTree(renderItems(oldState), renderItems(scheduledState))]]
}
`,
      errors: [{ messageId: 'noStaleRender2Diff' }],
    },
  ],
  valid: [
    // activity-bar-worker after lvce-editor/activity-bar-worker#564
    `
export const render2 = (uid: number, diffResult: readonly number[]): readonly any[] | Promise<readonly any[]> => {
  const pendingDiffs = [...new Set([...diffResult, ...Diff2.diff2(uid)])]
  const { newState, oldState } = ActivityBarStates.get(uid)
  ActivityBarStates.set(uid, newState, newState)
  const commands = ApplyRender.applyRender(oldState, newState, pendingDiffs)
  if (!RendererProcess.isConnected()) {
    return commands
  }
  return renderDirect(uid, commands)
}
`,
    // ports-view
    `
export const render2 = (uid: number, diffResult: readonly number[]) => {
  const pendingDiffs = [...new Set([...diffResult, ...Diff2.diff2(uid)])]
  const { oldState, scheduledState } = PortsStates.get(uid)
  const commands = pendingDiffs.map((diffType) => getRenderer(diffType)(oldState, scheduledState))
  PortsStates.set(uid, scheduledState, scheduledState)
  return commands
}
`,
    // explorer-view
    `
export const render2 = async (uid: number, _diffResult: readonly number[]): Promise<readonly any[]> => {
  const { newState, oldState, scheduledState } = ExplorerStates.get(uid)
  const diffResult = Diff.diff(oldState, scheduledState)
  ExplorerStates.set(uid, scheduledState, newState, scheduledState)
  return ApplyRender.applyRender(oldState, scheduledState, diffResult)
}
`,
    // main-area-worker, editor-worker
    `
export const render2 = (uid: number, _diffResult: readonly number[]) => {
  const { newState, oldState } = States.get(uid)
  const diffResult = Diff.diff(oldState, newState)
  States.set(uid, newState, newState)
  return ApplyRender.applyRender(oldState, newState, diffResult)
}
`,
    // text-search-view
    `
export const render2 = (uid, diffResult) => {
  const { newState, oldState } = SearchViewStates.get(uid)
  const currentDiff = [...new Set([...Diff.diff(oldState, newState), ...diffResult])]
  SearchViewStates.set(uid, newState, newState)
  return ApplyRender.applyRender(oldState, newState, currentDiff)
}
`,
    // diff-view: the diff is recomputed in a helper in the same file
    `
const getRenderDiffResult = (oldState, newState, diffResult) => {
  const missing = Diff.diff(oldState, newState).filter((item) => !diffResult.includes(item))
  return [...diffResult, ...missing]
}

export const render2 = (uid, diffResult) => {
  const { newState, oldState } = DiffViewStates.get(uid)
  DiffViewStates.set(uid, newState, newState)
  return ApplyRender.applyRender(oldState, newState, getRenderDiffResult(oldState, newState, diffResult))
}
`,
    `
export const render2 = (uid, diffResult) => {
  const { newState, oldState } = States.get(uid)
  States.set(uid, newState, newState)
  return ApplyRender.applyRender(oldState, newState, getPendingDiffs(uid, diffResult))
}

function getPendingDiffs(uid, diffResult) {
  return [...new Set([...diffResult, ...diff2(uid)])]
}
`,
    // the diff result of the caller is not used: everything is rendered
    `
export const render2 = async (uid, _diffResult) => {
  const { newState } = SecretsViewStates.get(uid)
  SecretsViewStates.set(uid, newState, newState)
  return [[ViewletCommand.SetDom2, uid, getSecretsViewVirtualDom(newState)]]
}
`,
    `
export const render2 = (uid) => {
  const { newState } = States.get(uid)
  States.set(uid, newState, newState)
  return [[ViewletCommand.SetDom2, uid, getVirtualDom(newState)]]
}
`,
    // the state is not marked as rendered here
    `
export const render2 = (uid, diffResult) => {
  const { newState, oldState } = States.get(uid)
  return ApplyRender.applyRender(oldState, newState, diffResult)
}
`,
    `
export const render2 = (uid, diffResult) => {
  const { newState, oldState } = States.get(uid)
  States.set(uid, oldState, newState)
  return ApplyRender.applyRender(oldState, newState, diffResult)
}
`,
    `
export const render2 = (uid, diffResult) => {
  cache.set(uid, diffResult)
  const { newState, oldState } = States.get(uid)
  return ApplyRender.applyRender(oldState, newState, diffResult)
}
`,
    // other functions
    `
export const render = (uid, diffResult) => {
  const { newState, oldState } = States.get(uid)
  States.set(uid, newState, newState)
  return ApplyRender.applyRender(oldState, newState, diffResult)
}
`,
    `
export const renderInstance = (instanceId, diffResult) => {
  const uid = States.resolveUid(instanceId)
  return render2(uid, diffResult)
}
`,
    `export const render2 = Render2.render2`,
  ],
})
