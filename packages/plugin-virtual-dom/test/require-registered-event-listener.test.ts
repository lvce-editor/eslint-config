import { Linter, RuleTester } from 'eslint'
import { deepEqual } from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import tseslint from 'typescript-eslint'
import * as rule from '../src/rules/require-registered-event-listener.ts'

const fixtures = fileURLToPath(new URL('../fixtures/require-registered-event-listener', import.meta.url))

const getFilename = (fixture: string, ...segments: readonly string[]): string => {
  return join(fixtures, fixture, ...segments)
}

const virtualDomFile = (fixture: string): string => {
  return getFilename(fixture, 'src', 'parts', 'GetDom', 'GetDom.ts')
}

const unregistered = (name: string): { readonly data: Record<string, string>; readonly messageId: string } => {
  return {
    data: {
      name,
    },
    messageId: 'unregistered',
  }
}

const namespaceImport = `import * as DomEventListenerFunctions from '../DomEventListenerFunctions/DomEventListenerFunctions.ts'`

const typescriptRuleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 'latest',
    parser: tseslint.parser,
    sourceType: 'module',
  },
})

typescriptRuleTester.run('require-registered-event-listener', rule, {
  invalid: [
    {
      code: `
${namespaceImport}

export const getCloseButtonDom = () => {
  return {
    childCount: 0,
    onClick: DomEventListenerFunctions.HandleClose,
    type: VirtualDomElements.Button,
  }
}
`,
      errors: [{ ...unregistered('DomEventListenerFunctions.HandleClose'), column: 14, line: 7 }],
      filename: virtualDomFile('numeric'),
    },
    {
      code: `
import { HandleClose } from '../DomEventListenerFunctions/DomEventListenerFunctions.ts'

export const closeButton = { childCount: 0, onClick: HandleClose, type: VirtualDomElements.Button }
`,
      errors: [unregistered('HandleClose')],
      filename: virtualDomFile('numeric'),
    },
    {
      code: `
import { HandleFocus as Focus } from '../DomEventListenerFunctions/DomEventListenerFunctions.js'

export const input = { childCount: 0, onFocus: Focus, type: VirtualDomElements.Input }
`,
      errors: [unregistered('Focus')],
      filename: virtualDomFile('numeric'),
    },
    {
      // A listener that is only listed in trackPointerEvents of another listener is not registered itself.
      code: `
${namespaceImport}

export const slider = {
  childCount: 0,
  onPointerDown: DomEventListenerFunctions.HandlePointerDown,
  onPointerUp: DomEventListenerFunctions.HandlePointerUp,
  type: VirtualDomElements.Div,
}
`,
      errors: [unregistered('DomEventListenerFunctions.HandlePointerUp')],
      filename: virtualDomFile('numeric'),
    },
    {
      code: `
${namespaceImport}

export const getButtonDom = (closable) => {
  return {
    childCount: 0,
    onClick: closable ? DomEventListenerFunctions.HandleClose : DomEventListenerFunctions.HandleClick,
    onFocus: (DomEventListenerFunctions.HandleFocus as number),
    type: VirtualDomElements.Button,
  }
}
`,
      errors: [unregistered('DomEventListenerFunctions.HandleClose'), unregistered('DomEventListenerFunctions.HandleFocus')],
      filename: virtualDomFile('numeric'),
    },
    {
      // The listener id reaches the node through a descriptor object.
      code: `
${namespaceImport}

export const getButtons = () => {
  return [
    { label: 'Open', onClick: DomEventListenerFunctions.HandleClick },
    { label: 'Close', onClick: DomEventListenerFunctions.HandleClose },
  ]
}
`,
      errors: [{ ...unregistered('DomEventListenerFunctions.HandleClose'), line: 7 }],
      filename: virtualDomFile('numeric'),
    },
    {
      code: `
import * as DomEventListenerFunctions from '../src/parts/DomEventListenerFunctions/DomEventListenerFunctions.ts'

const expectedDom = [{ childCount: 0, onClick: DomEventListenerFunctions.HandleClose, type: VirtualDomElements.Button }]
`,
      errors: [unregistered('DomEventListenerFunctions.HandleClose')],
      filename: getFilename('numeric', 'test', 'GetDom.test.ts'),
    },
  ],
  valid: [
    {
      code: `
${namespaceImport}

export const getDom = () => {
  return [
    {
      childCount: 1,
      onBlur: DomEventListenerFunctions.HandleBlur,
      onClick: DomEventListenerFunctions.HandleClick,
      onInput: DomEventListenerFunctions.HandleInput,
      onPointerDown: DomEventListenerFunctions.HandlePointerDown,
      onPointerMove: DomEventListenerFunctions.HandlePointerMove,
      type: VirtualDomElements.Div,
    },
  ]
}
`,
      filename: virtualDomFile('numeric'),
    },
    {
      // registered in another module through a named import
      code: `
${namespaceImport}

export const list = { childCount: 0, onWheel: DomEventListenerFunctions.HandleWheel, type: VirtualDomElements.Div }
`,
      filename: virtualDomFile('numeric'),
    },
    {
      // Listeners are looked up by value, so a constant with the value of a registered listener is registered too.
      code: `
${namespaceImport}

export const input = { childCount: 0, onBlur: DomEventListenerFunctions.HandleBlurInput, type: VirtualDomElements.Input }
`,
      filename: virtualDomFile('numeric'),
    },
    {
      // The registration can be an unsaved change of the linted file.
      code: `
${namespaceImport}

export const eventListeners = [{ name: DomEventListenerFunctions.HandleClose, params: ['handleClose'] }]

export const closeButton = { childCount: 0, onClick: DomEventListenerFunctions.HandleClose, type: VirtualDomElements.Button }
`,
      filename: virtualDomFile('numeric'),
    },
    {
      // not a constant of a module that names event listeners
      code: `
import * as CloseBehavior from '../CloseBehavior/CloseBehavior.ts'

export const dialogOptions = { onClose: CloseBehavior.Destroy }
`,
      filename: virtualDomFile('numeric'),
    },
    {
      // not an event property
      code: `
${namespaceImport}

export const command = { id: DomEventListenerFunctions.HandleClose }
`,
      filename: virtualDomFile('numeric'),
    },
    {
      // Listener ids that cannot be resolved to a constant of this package are ignored.
      code: `
import * as EventListenerIds from '@lvce-editor/constants'
import * as Missing from '../Missing/Missing.ts'

const HandleLocal = 100

export const getDom = (options) => {
  return [
    { childCount: 0, onClick: DomEventListenerFunctions.HandleClose, type: VirtualDomElements.Button },
    { childCount: 0, onClick: EventListenerIds.HandleClose, type: VirtualDomElements.Button },
    { childCount: 0, onClick: Missing.HandleClose, type: VirtualDomElements.Button },
    { childCount: 0, onClick: HandleLocal, type: VirtualDomElements.Button },
    { childCount: 0, onClick: options.onClick, type: VirtualDomElements.Button },
    { childCount: 0, onClick: 'handleClose', type: VirtualDomElements.Button },
    { childCount: 0, onClick: 2, type: VirtualDomElements.Button },
  ]
}
`,
      filename: virtualDomFile('numeric'),
    },
    {
      // String ids can be resolved through the legacy Events map of the renderer process.
      code: `
${namespaceImport}

export const sash = { childCount: 0, onPointerDown: DomEventListenerFunctions.HandleSashPointerDown, type: VirtualDomElements.Div }
`,
      filename: virtualDomFile('string'),
    },
    {
      // Registration names are computed, so the registered listeners are unknown.
      code: `
${namespaceImport}

export const closeButton = { childCount: 0, onClick: DomEventListenerFunctions.HandleClose, type: VirtualDomElements.Button }
`,
      filename: virtualDomFile('dynamic'),
    },
    {
      // The registration list spreads listeners of another package.
      code: `
${namespaceImport}

export const scrollBar = { childCount: 0, onPointerDown: DomEventListenerFunctions.HandleScrollBarPointerDown, type: VirtualDomElements.Div }
`,
      filename: virtualDomFile('foreign-spread'),
    },
    {
      // The package does not register event listeners itself.
      code: `
${namespaceImport}

export const closeButton = { childCount: 0, onClick: DomEventListenerFunctions.HandleClose, type: VirtualDomElements.Button }
`,
      filename: virtualDomFile('no-registrations'),
    },
    {
      // Without an absolute filename there is no package to search.
      code: `
${namespaceImport}

export const closeButton = { childCount: 0, onClick: DomEventListenerFunctions.HandleClose, type: VirtualDomElements.Button }
`,
      filename: 'src/parts/GetDom/GetDom.ts',
    },
  ],
})

const javascriptRuleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
  },
})

javascriptRuleTester.run('require-registered-event-listener-javascript', rule, {
  invalid: [
    {
      code: `
import * as DomEventListenerFunctions from '../DomEventListenerFunctions/DomEventListenerFunctions.js'

export const closeButton = { childCount: 0, onClick: DomEventListenerFunctions.HandleClose, type: VirtualDomElements.Button }
`,
      errors: [unregistered('DomEventListenerFunctions.HandleClose')],
      filename: getFilename('javascript', 'src', 'parts', 'GetDom', 'GetDom.js'),
    },
  ],
  valid: [
    {
      code: `
import * as DomEventListenerFunctions from '../DomEventListenerFunctions/DomEventListenerFunctions.js'

export const input = {
  childCount: 0,
  onClick: DomEventListenerFunctions.HandleClick,
  onKeyDown: DomEventListenerFunctions.HandleKeyDown,
  type: VirtualDomElements.Input,
}
`,
      filename: getFilename('javascript', 'src', 'parts', 'GetDom', 'GetDom.js'),
    },
    {
      // The registrations use TypeScript syntax that the configured parser cannot read, so they are unknown.
      code: `
import * as DomEventListenerFunctions from '../DomEventListenerFunctions/DomEventListenerFunctions.ts'

export const closeButton = { childCount: 0, onClick: DomEventListenerFunctions.HandleClose, type: VirtualDomElements.Button }
`,
      filename: getFilename('numeric', 'src', 'parts', 'GetDom', 'GetDom.js'),
    },
  ],
})

void test('picks up changed registrations and listener ids without restarting ESLint', () => {
  const workspace = mkdtempSync(join(tmpdir(), 'require-registered-event-listener-'))
  const writeSourceFile = (name: string, contents: string): void => {
    const directory = join(workspace, 'src', 'parts', name)
    mkdirSync(directory, { recursive: true })
    writeFileSync(join(directory, `${name}.ts`), contents)
  }
  const writeEventListeners = (names: readonly string[]): void => {
    const eventListeners = names.map((name) => `  { name: DomEventListenerFunctions.${name}, params: ['handleEvent'] },`)
    writeSourceFile('RenderEventListeners', `${namespaceImport}\n\nexport const renderEventListeners = () => [\n${eventListeners.join('\n')}\n]\n`)
  }
  // The linter only applies a configuration to files inside its working directory.
  const linter = new Linter({ cwd: workspace })
  const config: Linter.Config[] = [
    {
      files: ['**/*.ts'],
      languageOptions: {
        parser: tseslint.parser,
      },
      plugins: {
        'virtual-dom': {
          rules: {
            'require-registered-event-listener': rule,
          },
        },
      },
      rules: {
        'virtual-dom/require-registered-event-listener': 'error',
      },
    },
  ]
  const getReports = (listener: string): readonly (string | undefined)[] => {
    const code = `${namespaceImport}\nexport const button = { childCount: 0, onClick: DomEventListenerFunctions.${listener}, type: VirtualDomElements.Button }\n`
    const messages = linter.verify(code, config, { filename: join(workspace, 'src', 'parts', 'GetDom', 'GetDom.ts') })
    return messages.map((message: { readonly messageId?: string }) => message.messageId)
  }
  try {
    writeSourceFile('DomEventListenerFunctions', 'export const HandleClick = 1\nexport const HandleClose = 2\n')
    writeEventListeners(['HandleClick'])
    deepEqual(getReports('HandleClick'), [])
    deepEqual(getReports('HandleClose'), ['unregistered'])

    writeEventListeners(['HandleClick', 'HandleClose'])
    deepEqual(getReports('HandleClose'), [])

    writeSourceFile('DomEventListenerFunctions', 'export const HandleClick = 1\nexport const HandleClose = 2\nexport const HandleCloseAll = 30\n')
    deepEqual(getReports('HandleCloseAll'), ['unregistered'])
  } finally {
    rmSync(workspace, { force: true, recursive: true })
  }
})
