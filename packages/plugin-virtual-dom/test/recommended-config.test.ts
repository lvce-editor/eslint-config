import { Linter } from 'eslint'
import { deepEqual, equal } from 'node:assert/strict'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import tseslint from 'typescript-eslint'
import recommended, { strict } from '../src/index.ts'

void test('disables static node hoisting in test files', () => {
  const code = `
import { VirtualDomElements } from './constants.js'

export const getNode = () => {
  return {
    childCount: 0,
    type: VirtualDomElements.Div,
  }
}
`

  const linter = new Linter()
  const sourceMessages = linter.verify(code, recommended, {
    filename: 'src/getNode.js',
  })
  equal(sourceMessages.length, 1)
  equal(sourceMessages[0].ruleId, 'virtual-dom/hoist-static-nodes')

  const testMessages = linter.verify(code, recommended, {
    filename: 'test/getNode.test.js',
  })
  deepEqual(testMessages, [])
})

void test('allows normal class name strings in test files', () => {
  const code = `
const node = {
  className: 'Button ButtonActive',
  type: VirtualDomElements.Button,
}
`

  const linter = new Linter()
  const sourceMessages = linter.verify(code, recommended, {
    filename: 'src/getNode.js',
  })
  equal(sourceMessages.length, 1)
  equal(sourceMessages[0].ruleId, 'virtual-dom/prefer-merge-class-names')

  const testMessages = linter.verify(code, recommended, {
    filename: 'test/getNode.test.js',
  })
  deepEqual(testMessages, [])
})

void test('enables strict rules only in the strict preset', () => {
  const code = `
const node = {
  childCount: 0,
  onContextmenu: Events.ContextMenu,
  type: VirtualDomElements.Div,
}
`

  const linter = new Linter()
  const recommendedMessages = linter.verify(code, recommended, {
    filename: 'src/getNode.js',
  })
  deepEqual(recommendedMessages, [])

  const strictMessages = linter.verify(code, strict, {
    filename: 'src/getNode.js',
  })
  equal(strictMessages.length, 1)
  equal(strictMessages[0].ruleId, 'virtual-dom/valid-event-properties')
})

void test('allows literal class names in strict test fixtures', () => {
  const code = `
const node = {
  ariaLabel: 'Test',
  childCount: 0,
  className: 'Button',
  type: VirtualDomElements.Button,
}
`

  const linter = new Linter()
  const sourceMessages = linter.verify(code, strict, {
    filename: 'src/getNode.js',
  })
  let hasClassNameDiagnostic = false
  for (const message of sourceMessages) {
    if (message.ruleId === 'virtual-dom/prefer-class-name-constants') {
      hasClassNameDiagnostic = true
    }
  }
  equal(hasClassNameDiagnostic, true)

  const testMessages = linter.verify(code, strict, {
    filename: 'test/getNode.test.js',
  })
  deepEqual(testMessages, [])
})

void test('enables URL.canParse preference in the recommended preset', () => {
  const code = `
try {
  const url = new URL(value)
} catch {
  handleInvalidUrl()
}
`

  const linter = new Linter()
  const messages = linter.verify(code, recommended, {
    filename: 'src/parseUrl.js',
  })
  equal(messages.length, 1)
  equal(messages[0].ruleId, 'virtual-dom/prefer-url-can-parse')
})

void test('disallows tree helpers in the recommended preset', () => {
  const code = `tree(VirtualDomElements.Div, { className: ClassNames.DrawView }, [])`

  const linter = new Linter()
  const messages = linter.verify(code, recommended, {
    filename: 'src/getNode.js',
  })
  equal(messages.length, 1)
  equal(messages[0].ruleId, 'virtual-dom/no-tree-helper')
})

void test('disallows element helpers in the recommended preset', () => {
  const code = `element(VirtualDomElements.Div, { className: ClassNames.DrawView }, [])`

  const linter = new Linter()
  const messages = linter.verify(code, recommended, {
    filename: 'src/getNode.js',
  })
  equal(messages.length, 1)
  equal(messages[0].ruleId, 'virtual-dom/no-element-helper')
})

void test('disallows local text helpers in the recommended preset', () => {
  const code = `const text = (value) => ({ childCount: 0, text: value, type: VirtualDomElements.Text })`

  const linter = new Linter()
  const messages = linter.verify(code, recommended, {
    filename: 'src/getNode.js',
  })
  equal(messages.length, 1)
  equal(messages[0].ruleId, 'virtual-dom/no-text-helper')
})

void test('enforces class name hoisting in source files only', () => {
  const code = `import { mergeClassNames } from '@lvce-editor/virtual-dom-worker';
export const render = () => mergeClassNames('Button', 'Disabled')`
  const linter = new Linter()
  for (const config of [recommended, strict]) {
    const messages = linter.verify(code, config, { filename: 'src/render.js' })
    equal(messages.length, 1)
    equal(messages[0].ruleId, 'virtual-dom/hoist-class-names')
    deepEqual(linter.verify(code, config, { filename: 'test/render.test.js' }), [])
  }
})

void test('restricts dependency versions in root and workspace manifests', () => {
  const linter = new Linter()
  for (const config of [recommended, strict]) {
    for (const filename of ['package.json', 'packages/worker/package.json']) {
      const messages = linter.verify('{"devDependencies":{"typescript":"7.0.2","eslint":"11.0.0"}}', config, { filename })
      deepEqual(
        messages.map((message: { readonly ruleId: string | null; readonly message: string }) => message.ruleId),
        ['virtual-dom/no-restricted-dependencies', 'virtual-dom/no-restricted-dependencies'],
      )
      deepEqual(linter.verify('{"devDependencies":{"typescript":"^6.0.3","eslint":"10.8.1"}}', config, { filename }), [])
    }
  }
})

void test('disallows view state mutation in the recommended preset', () => {
  const code = `export const handleFocus = (state) => { state.focused = true; return state }`
  const linter = new Linter()
  const messages = linter.verify(code, recommended, { filename: 'src/handleFocus.js' })
  equal(messages.length, 1)
  equal(messages[0].ruleId, 'virtual-dom/no-state-mutation')
})

void test('requires States namespace imports to match their module in the recommended preset', () => {
  const code = `import * as FindWidgetStates from '../CompletionStates/CompletionStates.js'\nexport const get = (uid) => FindWidgetStates.get(uid)`
  const linter = new Linter()
  const messages = linter.verify(code, recommended, { filename: 'src/render2.js' })
  equal(messages.length, 1)
  equal(messages[0].ruleId, 'virtual-dom/states-import-matches-module')
})

void test('disallows rendering a stale diff result in the recommended preset', () => {
  const code = `
export const render2 = (uid, diffResult) => {
  const { newState, oldState } = States.get(uid)
  States.set(uid, newState, newState)
  return ApplyRender.applyRender(oldState, newState, diffResult)
}
`
  const linter = new Linter()
  const messages = linter.verify(code, recommended, { filename: 'src/Render2.js' })
  equal(messages.length, 1)
  equal(messages[0].ruleId, 'virtual-dom/no-stale-render2-diff')
})

void test('disallows conditionally spread aria props in the recommended preset', () => {
  const code = `export const getDom = (disabled) => [{ childCount: 0, type: VirtualDomElements.Button, ...(disabled && { ariaDisabled: true }) }]`
  const linter = new Linter()
  const messages = linter.verify(code, recommended, { filename: 'src/getDom.js' })
  equal(messages.length, 1)
  equal(messages[0].ruleId, 'virtual-dom/no-conditional-aria-attribute')
})

void test('disallows autofocus on virtual-dom nodes in the recommended preset', () => {
  const code = `export const getInputDom = (name) => ({ autofocus: true, childCount: 0, name, type: VirtualDomElements.Input })`
  const linter = new Linter()
  for (const config of [recommended, strict]) {
    const messages = linter.verify(code, config, { filename: 'src/getInputDom.js' })
    equal(messages.filter((message: { readonly ruleId: string | null }) => message.ruleId === 'virtual-dom/no-autofocus').length, 1)
  }
})

void test('disallows raw view uids in class selectors in the recommended preset', () => {
  const code = 'export const getCss = (uid, height) => `.Search-${uid} .SearchHeader { height: ${height}px; }`'
  const linter = new Linter()
  const messages = linter.verify(code, recommended, { filename: 'src/getCss.js' })
  equal(messages.length, 1)
  equal(messages[0].ruleId, 'virtual-dom/no-unescaped-uid-in-class-name')
})

void test('disallows any-typed state parameters only in the strict preset, outside of test files', () => {
  const code = `export const focusNext = (state: any) => ({ ...state, focused: true })`
  const typescript = { files: ['**/*.ts'], languageOptions: { parser: tseslint.parser } }
  const linter = new Linter()
  const recommendedMessages = linter.verify(code, [...recommended, typescript], { filename: 'src/focusNext.ts' })
  deepEqual(recommendedMessages, [])

  const strictMessages = linter.verify(code, [...strict, typescript], { filename: 'src/focusNext.ts' })
  equal(strictMessages.length, 1)
  equal(strictMessages[0].ruleId, 'virtual-dom/no-any-state')

  const testMessages = linter.verify(code, [...strict, typescript], { filename: 'test/focusNext.test.ts' })
  deepEqual(testMessages, [])
})

void test('disallows discarded state results in source files of the recommended preset', () => {
  const ruleId = 'virtual-dom/no-discarded-state-result'
  for (const config of [recommended, strict]) {
    const levels: unknown[] = []
    for (const item of config) {
      if (item.rules && ruleId in item.rules) {
        levels.push([item.files?.[0], item.rules[ruleId]])
      }
    }
    deepEqual(levels, [
      ['**/*.{js,mjs,cjs,ts,mts,cts}', 'error'],
      ['**/test/**/*.{js,mjs,cjs,ts,mts,cts}', 'off'],
    ])
  }
})

void test('requires keybinding commands to exist in the command map in the recommended preset', () => {
  const code = `export const getKeyBindings = () => [{ command: 'Source Control.focusFirst', key: KeyCode.Home }]`
  const filename = fileURLToPath(new URL('../fixtures/command-map/view/src/parts/GetKeyBindings/GetKeyBindings.js', import.meta.url))
  // Config file patterns are matched relative to the working directory of the linter.
  const linter = new Linter({ cwd: fileURLToPath(new URL('../fixtures/command-map/view/', import.meta.url)) })
  for (const config of [recommended, strict]) {
    const messages = linter.verify(code, config, { filename })
    equal(messages.length, 1)
    equal(messages[0].ruleId, 'virtual-dom/valid-keybinding-command')
  }
})

void test('requires event listener commands to exist in the command map in the recommended preset', () => {
  const code = `export const renderEventListeners = () => [{ name: 'handleFocus', params: ['handleFocus'] }]`
  const filename = fileURLToPath(new URL('../fixtures/command-map/view/src/parts/RenderEventListeners/RenderEventListeners.js', import.meta.url))
  // Config file patterns are matched relative to the working directory of the linter.
  const linter = new Linter({ cwd: fileURLToPath(new URL('../fixtures/command-map/view/', import.meta.url)) })
  for (const config of [recommended, strict]) {
    const messages = linter.verify(code, config, { filename })
    equal(messages.length, 1)
    equal(messages[0].ruleId, 'virtual-dom/valid-event-listener-command')
  }
})

void test('requires attached event listeners to be registered in the recommended preset', () => {
  const cwd = fileURLToPath(new URL('../fixtures/require-registered-event-listener/javascript', import.meta.url))
  const filename = fileURLToPath(new URL('../fixtures/require-registered-event-listener/javascript/src/parts/GetDom/GetDom.js', import.meta.url))
  const code = `import * as DomEventListenerFunctions from '../DomEventListenerFunctions/DomEventListenerFunctions.js'
export const getCloseButtonDom = (label) => ({ childCount: 0, name: label, onClick: DomEventListenerFunctions.HandleClose, type: VirtualDomElements.Button })`
  const linter = new Linter({ cwd })
  for (const config of [recommended, strict]) {
    const messages = linter.verify(code, config, { filename })
    equal(
      messages.filter((message: { readonly ruleId: string | null }) => message.ruleId === 'virtual-dom/require-registered-event-listener').length,
      1,
    )
  }
})
