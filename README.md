# @lvce-editor/eslint-config

> ESLint configuration for LVCE Editor

Explore the full LVCE Editor IDE at <https://lvce-editor.github.io/eslint-config/>.
The statically hosted editor runs directly in your browser without a development server.

## Quick-pick CSS linting

Projects that lint quick-pick stylesheets can add `recommendedQuickPickCss` to their
flat config. It enables CSS parsing and reports `contain: strict` on `.QuickPickItem`
selectors, where strict containment increased paint events in the LVCE quick-pick
benchmark. Other selectors can still use strict containment.

```js
import * as config from '@lvce-editor/eslint-config'

export default [...config.default, ...config.recommendedQuickPickCss]
```

## Dependency restrictions

The shared configuration and virtual DOM presets enable
`virtual-dom/no-restricted-dependencies` for `package.json`. It checks dependencies,
devDependencies, optionalDependencies, and peerDependencies. TypeScript must stay
within major version 6. ESLint is conservatively restricted to versions below
10.10.0 following the reported unsupported upgrade. Use an exact supported version
such as `10.8.1`, or an explicitly bounded range; `^10.8.1` permits the blocked upgrade.

The entire declared range must be supported. Tags, URLs, local paths, and npm aliases
are rejected for restricted packages because they do not establish a supported
version range. Other packages are unaffected. This checks manifests during linting;
it does not prevent npm installation or repair a toolchain that already fails to load.

Override or extend the defaults with `restrictions`. A range permits only versions
inside it; `false` bans a package entirely. For example, in a package.json config block:

```js
rules: {
  'virtual-dom/no-restricted-dependencies': ['error', {
    restrictions: {
      'some-package': false,
      'another-package': '^2.0.0',
    },
  }],
}
```

The recommended e2e configuration enables `e2e/require-await-using-extension`.
Declare each extension added by a test with `await using`, for example
`await using _extension = await Extension.addWebExtension(uri)`, so it is removed
when the test ends and does not affect later tests. Bare, `const` or `let`
declarations are reported. The autofix adds the binding in the test body only.

The recommended e2e configuration enables `e2e/require-awaited-opfs-cleanup`.
Create OPFS entries inside `try` and await matching `removeEntry` calls in `finally`;
use `{ recursive: true }` for directories. Nested entries may share their parent
directory's recursive cleanup. Writable streams also require an awaited `close()`
in `finally`, so failed writes and assertions still release test resources.
Acquisition immediately before the protecting `try` is supported. Conditional,
unawaited, deferred, mismatched, and unreachable cleanup is rejected.

```ts
const root = await navigator.storage.getDirectory()
try {
  const file = await root.getFileHandle('example.txt', { create: true })
  const writable = await file.createWritable()
  try {
    await writable.write('example')
  } finally {
    await writable.close()
  }
} finally {
  await root.removeEntry('example.txt')
}
```

The recommended e2e configuration enables `e2e/require-assertion-after-last-action`. An action that runs after the
last assertion of an exported `test` is never verified, so the test passes even when the action does nothing. Actions
are calls on the test API objects destructured from the test parameters, such as `ContextMenu.selectItem(...)` or
`Command.execute('Chat.openDebugView')`. Assertions are `expect(...)` matchers, `should*`, `waitFor*`, `assert*` and
`verify*` calls (also as `Command.execute` ids), helpers that receive `expect` or assert in the same file, and `throw`.
Reads (`get*`, `read*`, `is*`, `has*`, `create*`, `resolve*`), calls inside `finally`, and the cleanup calls
`Settings.update`, `Preferences.update`, `FileSystem.remove`, `Main.closeAllEditors` and `PointerCapture.unmock` are
ignored. Tests without any assertion are left to `e2e/require-assertion`.

```ts
// reported
export const test: Test = async ({ ContextMenu, expect, Locator }) => {
  await expect(Locator('.MenuItem', { hasText: 'Explorer' })).toBeVisible()
  await ContextMenu.selectItem('Explorer')
}

// allowed
export const test: Test = async ({ ContextMenu, expect, Locator }) => {
  await expect(Locator('.MenuItem', { hasText: 'Explorer' })).toBeVisible()
  await ContextMenu.selectItem('Explorer')
  await expect(Locator('.Explorer')).toBeHidden()
}
```

## Prettier configuration

`eslint-config/prettier-config` (default config) requires the shared Prettier configuration in `package.json`:

```json
"prettier": { "printWidth": 150, "semi": false, "singleQuote": true }
```

A different `prettier` value is auto-fixed. A workspace root (a `package.json` with `workspaces`) without a `prettier`
key or a `.prettierrc*`/`prettier.config.*` file is reported. Pass `{ config: {...} }` to require a different configuration.

## Declared dependencies

The default rule `eslint-config/no-redundant-playwright` reports a direct `playwright` dependency when the same
`package.json` declares `@lvce-editor/test-with-playwright`, which already supplies Playwright.

The default configuration enables `n/no-extraneous-import`: every imported package must be declared in a `package.json`
of the project. In npm workspaces, the root and every workspace package count. Packages that are only installed as
a transitive dependency, such as `@jest/globals` through `jest`, are reported.

## RPC packages

`rpc/no-low-level-rpc-packages` (default config) reports imports of `@lvce-editor/ipc` and `@lvce-editor/json-rpc`.
Use `@lvce-editor/rpc`, which wraps both. For known classes the message names the replacement, for example
`IpcParentWithNodeWorker` → `NodeWorkerRpcParent`. The `rpc` package itself can allow them:

```js
rules: {
  'rpc/no-low-level-rpc-packages': ['error', { allow: ['@lvce-editor/ipc', '@lvce-editor/json-rpc'] }],
  'virtual-dom/no-restricted-dependencies': ['error', { restrictions: { '@lvce-editor/ipc': '*', '@lvce-editor/json-rpc': '*' } }],
}
```

`virtual-dom/no-restricted-dependencies` also forbids these two packages in `package.json`, and requires
`@lvce-editor/rpc` `>=6.0.0`, `@lvce-editor/rpc-registry` `>=9.0.0` and `@lvce-editor/virtual-dom-worker` `>=11.0.0`.

## View state after `await`

`virtual-dom/no-stale-state-after-await` (in `recommendedVirtualDom`) reports `...state` in an object after an `await` in
an async function whose first parameter is `state`, `oldState`, `newState` or typed as `*State`. Other commands can update
the view state while the `await` is pending, and spreading the captured `state` afterwards overwrites those changes:

```ts
// Reported
export const handleClick = async (state: State): Promise<State> => {
  const data = await RendererWorker.invoke('Data.get')
  return { ...state, data }
}

// OK: update the latest state
export const handleClick = async (context: AsyncCommandContext<State>): Promise<void> => {
  const data = await RendererWorker.invoke('Data.get')
  await context.updateState((state) => ({ ...state, data }))
}
```

`loadContent` and non-exported helpers in the same module are not checked, because they run before the view is visible.
Change the list with the `ignoreFunctions` option.

## Discarded state results

`virtual-dom/no-discarded-state-result` (in `recommendedVirtualDom`) reports a call to a state updater whose result is
thrown away. View state is immutable: a function such as `refresh(state: ExplorerState): Promise<ExplorerState>` returns
a new state and leaves its argument unchanged, so the update is lost when the call is used as a statement:

```ts
// Reported
export const handleWorkspaceChange = async (state: ExplorerState): Promise<ExplorerState> => {
  await Refresh.refresh(state)
  return state
}

// OK
export const handleWorkspaceChange = async (state: ExplorerState): Promise<ExplorerState> => {
  return Refresh.refresh(state)
}
```

The rule needs type information, so it only checks TypeScript files. A call statement (also under `await` or `void`) is
reported when the called function returns, directly or in a Promise, the same type as one of its arguments, that type is
an interface or type alias whose name ends in `State`, and the argument is a variable. Not reported are:

- functions that always return the state they were given (`return state`, also through another such function). They are
  called for their side effects, for example `await focus(state)`.
- functions that save the new state themselves with `*States.set(...)`.
- functions whose body is not available (callbacks, overloads, declaration files), generic functions, methods called on
  the state itself, and classes.

It is off in test files, where state updaters are called to check the commands they send.

## View state typed as `any`

`virtual-dom/no-any-state` is in `recommendedVirtualDomStrict`. It reports function parameters named `state`, `oldState`,
`newState`, `prevState`, `editor`, `oldEditor`, `newEditor` or `savedState` whose type annotation is `any` (also
`Readonly<any>` and unions with `any`). With `state: any`, neither the compiler nor the other view state rules can check
anything the function does with the state. It also applies when `@typescript-eslint/no-explicit-any` is turned off.

```ts
// Reported
export const focusNext = (state: any): any => {
  return { ...state, focusedIndex: state.focusedIndex + 1 }
}

// OK
export const focusNext = (state: ExplorerState): ExplorerState => {
  return { ...state, focusedIndex: state.focusedIndex + 1 }
}
```

`savedState` is persisted data that an older version or a different view may have written, so the rule asks for `unknown`
plus narrowing instead and offers that change as an editor suggestion. There is no auto-fix.

Only parameters of functions with a body are checked: variables, properties, function types and interface methods are not
reported, and neither are inline callbacks such as `editors.map((editor: any) => ...)`, where the name refers to a list
item. The rule is off in test files. It is not part of `recommendedVirtualDom`, because a codebase that already uses
`editor: any` throughout would get hundreds of reports.

## Diff result in `render2`

`virtual-dom/no-stale-render2-diff` (in `recommendedVirtualDom`) reports a `render2` function that marks the view state
as rendered with `States.set(uid, newState, newState)` but renders only the diff result passed as its second parameter.
`diff2` and `render2` are separate RPC calls, so the state can change in between, for example through a focus event. Those
changes are then marked as rendered without being drawn:

```ts
// Reported
export const render2 = (uid: number, diffResult: readonly number[]): readonly RenderCommand[] => {
  const { newState, oldState } = States.get(uid)
  States.set(uid, newState, newState)
  return ApplyRender.applyRender(oldState, newState, diffResult)
}

// OK: include changes that happened after diff2
export const render2 = (uid: number, diffResult: readonly number[]): readonly RenderCommand[] => {
  const pendingDiffs = [...new Set([...diffResult, ...Diff2.diff2(uid)])]
  const { newState, oldState } = States.get(uid)
  States.set(uid, newState, newState)
  return ApplyRender.applyRender(oldState, newState, pendingDiffs)
}
```

A call to `diff` or `diff2` in `render2`, or in a helper in the same file that `render2` calls, counts as recomputing the
diff. A `render2` that doesn't use its second parameter is not reported.

## RPC calls

These rules are in the default config.

- `rpc/prefer-registry-method` reports `X.invoke('Command.id', ...)` when `X` is imported from `@lvce-editor/rpc-registry`
  and the registry has a wrapper that passes its parameters straight through, for example
  `RendererWorker.invoke('Preferences.get', key)` → `RendererWorker.getPreference(key)`. It auto-fixes when the argument
  count matches the wrapper. The wrapper table is generated from a published `@lvce-editor/rpc-registry` version; update it with
  `npm run update-rpc-registry-methods [version]`.
- `rpc/no-manual-json-rpc-messages` reports hand-built `{ jsonrpc: '2.0', method: 'Namespace.method', ... }` objects. Use
  `rpc.send(...)` or `rpc.invoke(...)` from `@lvce-editor/rpc`. Messages for other protocols, such as Language Server Protocol
  methods like `initialize` or `textDocument/didOpen`, are not reported.
- `rpc/no-lazy-rpc-try-catch` reports a `try`/`catch` whose block only creates, stores (`Worker.set(rpc)`) or returns a lazy RPC
  from `@lvce-editor/rpc`, such as `LazyTransferMessagePortRpcParent.create(...)`. Lazy RPCs connect when they are first used, so
  the `catch` block never sees connection errors. It auto-fixes by removing the `try`/`catch` when that is safe.
- `rpc/no-unawaited-promise-binding` reports a variable that holds a Promise and is only stored, for example in an object
  (`{ commands }`), an array or a property (`state.x = promise`), but never awaited, returned or passed on. This catches a
  missing `await` such as `const commands = invoke('Widget.render2', uid)` followed by `{ ...widget, commands }`. Properties
  typed as `Promise<...>` are allowed. It needs type information, so it only checks TypeScript files, and it treats `invoke`
  and `invokeAndTransfer` calls that return `any` as Promises. It suggests adding `await` in async functions.
- `rpc/no-non-cloneable-argument` reports an argument of `X.invoke('Method', ...args)`, `X.invokeAndTransfer(...)` or
  `ApplicationRpc.invoke(applicationId, 'Method', ...args)` whose type can never be sent: a function, a `symbol` or a
  Promise, for example `invoke('ExtensionDetail.render2', uid, diffResult)` where `diffResult` is a missing-`await` Promise.
  RPC arguments are sent with structured clone (`postMessage`) or JSON. Object and array literals and object literal types
  are checked to a bounded depth, so `{ onDone: () => {} }` is reported too. It needs type information, so it only checks
  TypeScript files. `any`, `unknown`, type parameters, unions with a cloneable member (`callback | undefined`), class
  instances, values typed as an interface and library types (`Error`, `Map`, `MessagePort`, ...) are not reported. A Promise
  variable that is only stored in an object literal is left to `rpc/no-unawaited-promise-binding`.
- `rpc/no-discarded-viewlet-commands` reports renderer worker calls whose result is a list of render commands when that
  result is dropped, for example `await RendererWorker.resizeViewlet(uid, dimensions)` as a bare statement. The commands can
  include `Viewlet.commitPending`; when it is dropped, every later update of that view stays queued. Use the result, for
  example `await RendererWorker.invoke('Viewlet.applyCommands', commands)`, or return it. It checks
  `RendererWorker.resizeViewlet(...)` and `RendererWorker.invoke(...)` with `Viewlet.resize`, `Viewlet.hide` or
  `Viewlet.dispose` with `deferDom` set to `true`. More calls can be added:

  ```js
  rules: {
    'rpc/no-discarded-viewlet-commands': ['error', { commands: ['Layout.resizeChild'], methods: ['resizeChild'], functions: ['handleResize'] }],
  }
  ```

  `commands` are command ids passed to `RendererWorker.invoke`, `methods` are `RendererWorker` methods and `functions` are
  names of other functions that return render commands, such as a local wrapper. They are matched by name only, also as a
  method of any object, so only list names that are unambiguous in the project.

- `rpc/no-invoke-in-loop` reports an awaited RPC call in the body of a `for`, `for...of` or `for...in` loop: `await X.invoke(...)`,
  `await X.invokeAndTransfer(...)`, `await invoke(...)` and typed methods of `@lvce-editor/rpc-registry` exports such as
  `await RendererWorker.readFile(uri)`. Each iteration waits for its own round trip to another worker or process. Start the
  calls together or use one batch command:

  ```ts
  // Reported
  for (const uri of uris) {
    contents.push(await RendererWorker.readFile(uri))
  }

  // OK
  const contents = await Promise.all(uris.map((uri) => RendererWorker.readFile(uri)))
  ```

  It is a performance hint, so it only reports loops whose iterations look independent. It does not report a loop that can
  end early (`return`, `throw`, `break` or a labeled jump anywhere in its body), a loop that reads a variable from outside the
  loop that it also assigns (`state = await invoke('Reducer.apply', state, action)`, `offset += chunk.length`, `count++`), a
  loop that does not use its loop variable (repeating the same call), a loop over `items.reverse()` or `items.toReversed()`, a
  `for` loop that counts down, `for await`, `while` and `do...while` loops (polling, retrying, paging), calls inside a nested
  function, and a parameter named `invoke`. The loop is reported once, at its first awaited RPC call. Wrapper functions around
  `invoke`, such as `FileSystem.readFile(uri)` from a local module, are not recognized. Test files (`**/*.test.*`, `**/test/**`)
  and e2e folders (`**/*e2e*/**`) are not checked.

  The rule cannot see whether the calls have side effects that must happen in order, for example writes or render commands
  that depend on each other. Keep such a loop and disable the rule with the reason:
  `// eslint-disable-next-line rpc/no-invoke-in-loop -- patches must be queued in order`.

- `rpc/no-top-level-await-in-entry` reports top-level `await` (also `for await` and `await using`) in entry files matching
  `**/*Main.{js,mjs,ts,mts}`, such as `extensionMain.ts` or `explorerWorkerMain.ts`. With top-level `await` the entry module
  does not finish evaluating until the awaited promise settles. Move the code into an async `main` function and call it:

  ```ts
  // Reported
  await activate()

  // OK
  const main = async (): Promise<void> => {
    await activate()
  }

  main()
  ```

  `unicorn/prefer-top-level-await` is turned off for the same files, because it would report the `main()` call.
  To check more files, enable the rule for them and turn the unicorn rule off there:
  `{ files: ['**/*Process.ts'], rules: { 'rpc/no-top-level-await-in-entry': 'error', 'unicorn/prefer-top-level-await': 'off' } }`.

`rpc/no-untyped-invoke-result` is not in the default config, because existing projects have many untyped results and the
rule has no auto-fix. `X.invoke(...)` and `X.invokeAndTransfer(...)` return `any`, so the variable that holds the result is
implicitly `any` and nothing that uses it is type-checked. Enable it for TypeScript files:

```js
{
  files: ['**/*.ts'],
  rules: {
    'rpc/no-untyped-invoke-result': 'error',
  },
}
```

```ts
// Reported
const content = await FileSystemWorker.invoke('FileSystem.readFile', uri)
return content.length

// OK
const content: string = await FileSystemWorker.invoke('FileSystem.readFile', uri)
const content = await FileSystemWorker.readFile(uri)
```

It reports `const` and `let` declarations without a type annotation whose initializer is an awaited `invoke` or
`invokeAndTransfer` call of type `any`, including destructuring (`const { canceled } = await X.invoke(...)`). It needs type
information, so it only checks TypeScript files. A variable is not reported when every use already gives it a type or does
not depend on its type: it is returned from a function with a return type, passed to a typed or `unknown` parameter, stored
in a typed object, cast (`content as string`), checked with `typeof`, or only forwarded to another `invoke` call, as in
`invoke('X.render2', uid, diff)`. Casts on the call (`(await X.invoke(...)) as string`), calls that are not awaited and
results that are returned or assigned without a declaration are not reported either.

## Event listeners on long-lived targets

`recommendedVirtualDomStrict` enables `virtual-dom/no-unremoved-listener`. It is not part of `recommendedVirtualDom`, because
it cannot tell a setup function that runs once per page from one that runs once per view. It reports `addEventListener` calls inside a function
when the target lives as long as the page: `window`, `document`, `globalThis`, `self`, `document.body`,
`document.documentElement`, `visualViewport`, `navigator.*` and the result of `matchMedia(...)`. A listener that is added
every time a view is created and never removed keeps the view alive and keeps firing after the view is disposed. Listeners
on elements that the view creates are not reported, because they go away with the element. Calls at the module top level
are not reported either.

A call is allowed when its options include `signal` or `once: true`, or when the same file calls `removeEventListener` with
the same target, event name and handler. An inline function or a `.bind(...)` call can never be removed, so it needs
`signal` or `once: true`.

```ts
// reported
export const create = (state) => {
  window.addEventListener('resize', () => handleResize(state))
}

// allowed
export const create = (state) => {
  window.addEventListener('resize', () => handleResize(state), { signal: state.abortController.signal })
}
```

## Registered event listeners

`virtual-dom/require-registered-event-listener` (in `recommendedVirtualDom`) reports an event listener id that is attached
through an `on*` property but has no `{ name, params }` entry in the event listeners of the package. The renderer looks the
id up in the listeners that the view registered. When there is none, it logs `listener not found` and attaches nothing, so
the event is ignored.

```ts
// DomEventListenerFunctions.ts
export const HandleClick = 1
export const HandleClose = 2

// RenderEventListeners.ts
export const renderEventListeners = (): readonly DomEventListener[] => {
  return [{ name: DomEventListenerFunctions.HandleClick, params: ['handleClick'] }]
}

// GetButtonsVirtualDom.ts
export const getButtonsVirtualDom = (): readonly VirtualDomNode[] => {
  return [
    // OK
    { childCount: 0, onClick: DomEventListenerFunctions.HandleClick, type: VirtualDomElements.Button },
    // Reported: no event listener is named DomEventListenerFunctions.HandleClose
    { childCount: 0, onClick: DomEventListenerFunctions.HandleClose, type: VirtualDomElements.Button },
  ]
}
```

The registrations are every `{ name, params }` object in the `src` directory of the package: the nearest `src` directory
above the linted file, or the one next to the nearest `package.json`. Listeners are compared by value, as the renderer does,
so a second constant with the value of a registered listener counts as registered. A listener that is only listed in the
`trackPointerEvents` of another listener is not registered.

Only numeric ids are checked, and only constants of a module that at least one registration takes its `name` from. String
ids such as `'handleSashPointerDown'` are not reported, because the renderer can also resolve them through the `Events` of
the viewlet in the renderer process. The id can be a namespace member, a named import or either side of a conditional, in a
node or in an object that describes one, such as `{ label, onClick: DomEventListenerFunctions.HandleClose }`.

Nothing is reported when the registrations cannot be resolved from the source: a package without registrations, a computed
`name` such as `names.map((name) => ({ name, params: [name] }))`, a list that spreads listeners imported from another
package, or a file that the configured parser cannot read.

The other files of the package are parsed with the configured parser and cached. Edits to them are noticed through their
modification time, and new files within ten seconds, so the rule stays correct in an editor. With `eslint --cache`, a file is
not linted again when only the registrations changed.

## E2E test best practices

The recommended e2e configuration also enables these rules for files under `e2e/`:

| Rule                                        | Enforces                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `e2e/no-imports`                            | No imports in tests, which stay self-contained, except type imports from `@lvce-editor/test-with-playwright` and helper files next to the test whose name starts with an underscore, such as `./_shared.ts`. The test runner does not run files that start with an underscore as tests, so shared setup and assertions go there.                                                                                                                   |
| `e2e/require-name-matches-filename`         | `export const name` equals the file name without its extension, so failures point at the right file and names stay unique. Auto-fixable.                                                                                                                                                                                                                                                                                                           |
| `e2e/no-manual-retry`                       | No polling loops (loops that `await` and then `break`, or loop until `Date.now()` reaches a deadline) and no `expect(...)` inside a `try`/`catch` whose `catch` does not rethrow. `expect(...)` already retries on its own.                                                                                                                                                                                                                        |
| `e2e/no-sleep-command`                      | No `Command.execute('Timeout.sleep', ...)`. Like `e2e/no-timeouts`, wait for an observable condition instead.                                                                                                                                                                                                                                                                                                                                      |
| `e2e/require-assertion`                     | Each exported `test` function calls `expect(...)`, a `should*` API such as `ClipBoard.shouldHaveText(...)`, an `assert*`/`verify*`/`waitFor*` helper, a helper that receives `expect`, or `throw`s on failure. Empty placeholder tests are reported.                                                                                                                                                                                               |
| `e2e/require-await`                         | Calls to the test API, such as `Editor.openCompletion()` or `expect(locator).toBeVisible()`, are awaited. Unlike `@typescript-eslint/no-floating-promises`, this works without type information, so calls on API objects that were not destructured or on misspelled methods are reported too. Use `void` to intentionally not await.                                                                                                              |
| `e2e/require-await-using-extension`         | Extensions added with `Extension.addWebExtension` or `Extension.addNodeExtension` are declared with `await using`, so they are removed when the test ends. Bare awaits, `const`, `let`, un-awaited calls and nested calls are reported. A bare `await` statement or a `const` directly in the test body is auto-fixable.                                                                                                                           |
| `e2e/require-setup-before-open`             | Fixture files are written before `Workspace.setUri`/`setPath`, extensions are added before the workspace or a file is opened, and settings are updated before `Main.openUri`, so setup does not race with the initial load. Setup followed by an assertion or a refresh, or after another action, is allowed.                                                                                                                                      |
| `e2e/require-skip-reason`                   | An enabled `export const skip` has a comment directly above it or at the end of its line saying why.                                                                                                                                                                                                                                                                                                                                               |
| `e2e/prefer-settings-update`                | `Settings.update(settings)` instead of `Command.execute('Preferences.update', settings)`. Auto-fixable when `Settings` is in scope.                                                                                                                                                                                                                                                                                                                |
| `e2e/prefer-should-have-helper`             | `await FileSystem.shouldHaveFile(uri, expected)` (or `Editor.shouldHaveText`/`shouldHaveSelections`) instead of reading the value once and throwing if it differs, which is flaky while the value settles. Auto-fixable when a single `if (...) throw` directly follows the read.                                                                                                                                                                  |
| `e2e/prefer-typed-api`                      | Typed test API calls such as `Explorer.clickCurrent()` instead of `Command.execute('Explorer.handleClickCurrent')` when the API method only forwards its parameters to that command and the installed test API version types the call. Auto-fixable; see below.                                                                                                                                                                                    |
| `e2e/no-text-selector`                      | No `text=` selectors, which match any element on the page. Scope the locator by class or attribute, or pass `{ hasText }`.                                                                                                                                                                                                                                                                                                                         |
| `e2e/no-nth-css-pseudo`                     | No `:nth-child(...)` or `:nth-of-type(...)` in locator selectors. Use `.nth(index)` assigned to a descriptive variable.                                                                                                                                                                                                                                                                                                                            |
| `e2e/no-nondeterministic-values`            | No `Date.now()`, `performance.now()`, `Math.random()`, `crypto.randomUUID()` or `new Date()` without arguments as test input. Use fixed values; `FileSystem.getTmpDir()` is already unique. Duration and deadline checks such as `Date.now() - start` are allowed.                                                                                                                                                                                 |
| `e2e/no-first-last`                         | No `.first()` or `.last()` on locators, which hide duplicated elements. Make the selector unique instead.                                                                                                                                                                                                                                                                                                                                          |
| `e2e/require-count-before-nth-interaction`  | Before interacting with `list.nth(index)` (`.click()`, `.hover()`, `.dispatchEvent()`, passing it to a test API action, ...), an earlier statement asserts `toHaveCount(...)` on the list or a positive assertion such as `toBeVisible()` on the item. Otherwise the index targets whatever is rendered there at that moment. Pass `{ checkAssertions: true }` to also require it before content assertions such as `toHaveText(...)` on the item. |
| `e2e/no-hardcoded-workspace-uri`            | Files that call `FileSystem.getTmpDir()` build URIs from its result instead of hardcoding `memfs://` URIs.                                                                                                                                                                                                                                                                                                                                         |
| `e2e/prefer-quickpick-select-current-index` | After `QuickPick.setValue(...)`, `QuickPick.open()` or another call that leaves the quick pick open, accept it with `QuickPick.selectCurrentIndex()` instead of `KeyBoard.press('Enter')`. The key press only reaches the quick pick while its input is focused and does not wait for the selection. Assertions between the two calls do not change that.                                                                                          |

`e2e/prefer-typed-api` auto-fixes when the argument count matches and the namespace is destructured from the test function's
first parameter, or can be added to it; `Command` is removed from the parameter list once it is no longer used. The method
table is generated from a published `@lvce-editor/test-worker` version; update it with `npm run update-test-api-methods [version]`.

The method table describes the latest test API, but a project may pin an older `@lvce-editor/test-with-playwright` that does
not have every method yet. In type-checked files the rule therefore also looks the method up in the installed version: on the
type of the object that `Command` comes from, which is the destructured parameter of `export const test: Test = async ({ Command }) => {}`
or `api` in `api.Command.execute(...)`. A call is only reported when that type has the namespace and the method, the method
accepts the passed arguments, and, if the result of the call is used, the method returns what the call is typed to return.

```ts
// @lvce-editor/test-with-playwright is pinned to a version whose `Workspace` has no `setUri` yet
export const test: Test = async ({ Command, Explorer }) => {
  await Command.execute('Workspace.setUri', tmpDir) // not reported: the installed version does not type Workspace.setUri
  await Command.execute('Explorer.focusIndex', 0) // reported: use Explorer.focusIndex(0)
}
```

The method table alone decides, as it does in files that are linted without type information, when the installed types say
nothing: the object is typed as `any` (an untyped test function, dependencies that are not installed), the namespace or the
method is typed as `any`, or `Command` is passed to a helper on its own.

Assertions made through a helper with a different name can be allowed explicitly:

```js
rules: {
  'e2e/require-assertion': ['error', { assertionFunctions: ['checkEditorContent'] }],
}
```

```ts
// webkit does not grant clipboard permissions in CI
export const skip = ['webkit']

export const test: Test = async ({ expect, FileSystem, Locator, Workspace }) => {
  const tmpDir = await FileSystem.getTmpDir()
  await FileSystem.setFiles([{ content: '', uri: `${tmpDir}/file1.txt` }])
  await Workspace.setUri(tmpDir)
  const file1 = Locator('.TreeItem[aria-label="file1.txt"]')
  await expect(file1).toBeVisible()
}
```

The default configuration includes type-aware extension provider checks. The
`recommendedExtension` export also provides these checks as a standalone preset:

```js
import * as config from '@lvce-editor/eslint-config'

export default [...config.default]
```

This preset uses the TypeScript parser and project service configured by the
shared default configuration. When using it on its own, configure
`typescript-eslint` with `parserOptions.projectService: true`.

`extension/no-empty-optional-provider-method` reports optional methods declared
by `@lvce-editor/api` provider interfaces whose result explicitly allows
`undefined`, when their implementation is empty or
only returns `undefined` (including async methods and arrow functions). For
example, omit `CompletionProvider.resolveCompletionItem` when there is nothing
to resolve. Required methods, optional `void` methods, untyped objects, and methods that return a value
or do work are left alone. The rule deliberately provides no automatic fix:
removing a method can affect code that inspects a provider's properties.

## TypeScript strictness

The default configuration enables:

- `@typescript-eslint/switch-exhaustiveness-check`: a `switch` over a union must handle every member, or have a
  `default` case. Switches over non-union values don't need a `default`.
- `@typescript-eslint/ban-ts-comment`: use `// @ts-expect-error -- reason` instead of `@ts-ignore` or
  `@ts-nocheck`. Unlike `@ts-ignore`, TypeScript reports an `@ts-expect-error` that is no longer needed.
- `@typescript-eslint/no-explicit-any`: use a precise type, a generic, or `unknown` instead of `any`.

## Unused `eslint-disable` comments

The default configuration reports an `eslint-disable`, `eslint-disable-line` or `eslint-disable-next-line` comment as an
error when the rule it names no longer reports anything there (`linterOptions.reportUnusedDisableDirectives`). ESLint
only warns about these by default, which does not fail `eslint .`, so comments stay behind after the code or the rule
changed and then hide the next real problem on that line. `eslint --fix` removes them.

## Unit tests

The default configuration enables `unit-test/no-real-timers` for `**/*.test.ts` (also available on its own as
`recommendedUnitTest`). It reports `setTimeout` and `setInterval` calls, including `globalThis.setTimeout` and
`await setTimeout(ms)` from `node:timers/promises`, because waiting for real time makes tests slow and flaky. Await the
promise or event under test instead. Files that call `jest.useFakeTimers()` are not checked, since their timers don't
wait for real time.

`unit-test/require-state-isolation` is also in `recommendedUnitTest`. View state registries such as `ExplorerStates` or
`EditorStates` are module-level, so entries a test writes with `ExplorerStates.set(uid, ...)` are still there in the next
test of the same file. When an imported `*State`/`*States` module is written (`set(uid, ...)`, `add`, `register`, also via a
helper function defined in the file) in two or more tests, or in a test and at module level, the rule reports the first write
of every later test unless a `beforeEach`/`afterEach` at file level or in an enclosing `describe` resets it (`X.clear()`,
`X.reset()`, `X.dispose(uid)`, `X.remove(id)`, assigning `X.state...`, or `jest.resetModules()`), or the test calls
`X.clear()`/`X.reset()` before writing:

```ts
afterEach(() => {
  ExplorerStates.clear()
})
```

Single-argument `X.set(value)` calls replace the whole state and are not reported. Registries created with
`ViewletRegistry.create()` already have a `clear` method; re-export it from the registry module to use it in tests.

The default configuration also enables two `eslint-plugin-jest` rules for `**/*.test.ts` that are not part of its
recommended set:

- `jest/prefer-strict-equal`: use `toStrictEqual` instead of `toEqual`. `toEqual` ignores properties that are
  `undefined`, treats a sparse array like one with `undefined` entries and does not compare object types, so
  `expect({ a: 1, b: undefined }).toEqual({ a: 1 })` passes. The rule offers a suggestion but no automatic fix, because
  a test that only passed thanks to that leniency fails after the change and has to be looked at.
- `jest/require-to-throw-message`: pass the expected message or error to `toThrow`. A bare `toThrow()` also passes
  when the code throws for an unrelated reason.

## View state cleanup

`virtual-dom/no-uncleared-module-state` is in `recommendedVirtualDom`. It reports module-level `new Map()`, `new Set()`,
`Object.create(null)` or `{}` collections that store entries by view uid (`x.set(uid, ...)`, `x.add(editorUid)`,
`x[state.uid] = ...`) but never remove them with `x.delete(...)`, `x.clear()`, `delete x[...]` or by reassigning `x`. Each
opened and closed view would otherwise leak its entry. Exported collections and collections passed to a function are not
reported, because another module may clean them up.

## Command references

`virtual-dom/valid-keybinding-command` is in `recommendedVirtualDom`. The `command` of a keybinding is a string that nothing
else checks, so a typo or a removed command leaves a key that does nothing. For every object with a `key` and a string
`command`, the rule reads the `commandMap` of the package (`src/parts/CommandMap/CommandMap.ts`, looked up from the linted
file up to the package root) and reports a command that is not in it:

```ts
// src/parts/CommandMap/CommandMap.ts
export const commandMap = {
  'RunAndDebug.focusNext': WrapCommand.wrapCommand(focusNext),
}

// src/parts/GetKeyBindings/GetKeyBindings.ts
export const getKeyBindings = () => [
  { command: 'Run And Debug.focusNext', key: KeyCode.DownArrow },
  { command: 'Run And Debug.focusFirst', key: KeyCode.Home }, // reported
]
```

The prefix of a keybinding is the view id, which can be spelled differently than the command map prefix. Prefixes are
compared without spaces and case, and a command is accepted when the command map has it under any prefix. Commands with a
prefix that the command map does not use, such as `Editor.executeWidgetCommand` in a widget worker, belong to another worker
and are not checked, and neither are `focus` and `hotReload`, which the renderer worker adds to a view itself. When a command
is at most two edits away from an existing one, the message names it and a suggestion replaces it.

Nothing is reported when the package has no command map, or when its keys are not known statically: a spread of an imported
object, a computed key, or keys added after the declaration. A spread of an object literal of the same file is followed.

`virtual-dom/valid-event-listener-command` is in `recommendedVirtualDom` as well and checks event listeners against the same
command map. The renderer sends the `params` of a listener as `Viewlet.executeViewletCommand(uid, ...params)`, so the first
parameter is a command id of the view: a key of the command map without its prefix. A listener whose command is missing
throws when its event fires:

```ts
// src/parts/CommandMap/CommandMap.ts
export const commandMap = {
  'Problems.handleFilterInput': WrapCommand.wrapCommand(handleFilterInput),
  'Problems.renderEventListeners': renderEventListeners,
}

// src/parts/RenderEventListeners/RenderEventListeners.ts
export const renderEventListeners = () => [
  { name: DomEventListenerFunctions.HandleFilterInput, params: ['handleFilterInput', EventExpression.TargetValue] },
  { name: DomEventListenerFunctions.HandleClearFilterClick, params: ['clearFilter'] }, // reported
]
```

The rule looks at objects with a `name` and a `params` array that starts with a string. It only checks packages whose command
map has a `renderEventListeners` command. An editor widget has none: its elements belong to the editor, so its listeners run
editor commands. For those, the rule checks the command that `executeWidgetCommand` forwards to the widget worker instead:

```ts
// reported when the command map of the widget worker has no `FindWidget.handleClickReplace`
{ name: DomEventListenerFunctions.HandleClickReplace, params: ['executeWidgetCommand', 'FindWidget', 'FindWidget.handleClickReplace', 0, widgetId] }
```

A first parameter with a prefix (`Editor.handleInput`) is looked up as it is, and only when the command map uses that prefix.

## Tokenizer line state

`tokenizer/no-line-state-mutation` is part of the shared configuration, so `language-basics-*` extensions get it from
`config.default`; it is also exported as `recommendedTokenizer`. The `tokenizer` rules ship in the
`@lvce-editor/eslint-plugin-regex` package under their own `tokenizer` namespace. The `lineState` that `tokenizeLine`
receives is the saved end state of the previous line, and the editor passes it again whenever the line is tokenized again
after an edit. Mutating it corrupts that saved state, so highlighting depends on how often a line was tokenized.

```js
export const tokenizeLine = (line, lineState) => {
  const stack = lineState.stack
  stack.push(State.InsideSelector)
  return { stack, state, tokens }
}
```

Copy before changing anything:

```js
export const tokenizeLine = (line, lineState) => {
  const stack = [...lineState.stack]
  stack.push(State.InsideSelector)
  return { stack, state, tokens }
}
```

The rule checks functions named `tokenizeLine` and functions whose second parameter is named `lineState`. It reports
assignments to `lineState.x`, and in-place changes (`push`, `pop`, `splice`, `sort`, `add`, `delete`, `set`..., index
assignment, `.length = `) to `lineState.x` or to a local variable that holds `lineState.x` without copying it. Such a
variable is reported once, where it reads the line state. Spreading, `slice()`, `Array.from`, `new Set(...)` and
`structuredClone` create copies and are not reported, and neither is a line state value that is only read or returned
unchanged. Values passed to another function are not followed.

## Tokenizer regexes

`tokenizer/require-anchored-regex` is part of the shared configuration and of `recommendedTokenizer` as well. A tokenizer
matches its regexes against the rest of the line and expects the token at the start of that text:

```js
const part = line.slice(index)
if ((next = part.match(RE_VARIABLE_NAME))) {
  token = TokenType.VariableName
} else if ((next = part.match(RE_NUMERIC_OCTAL))) {
  token = TokenType.Numeric
}
const tokenLength = next[0].length
index += tokenLength
tokens.push(token, tokenLength)
```

A regex that does not start with `^` also matches further right. The tokenizer does not notice that: it emits a token of
`next[0].length` characters at the current position, with the wrong text and the wrong length.

```js
const RE_NUMERIC_OCTAL = /0(?:o|O)?[0-7][0-7_]*(n)?\b/
```

With this regex `café = 0o755` becomes the variable name `caf`, the number `é = 0` (the regex found `0o755` four characters
further right) and the variable name `o755`. Anchor the regex:

```js
const RE_NUMERIC_OCTAL = /^0(?:o|O)?[0-7][0-7_]*(n)?\b/
```

The rule checks `text.match(regex)` and `regex.exec(text)` inside a function named `tokenizeLine`, when the regex is a regex
literal or a `const` that is initialized with one. A regex is anchored when every top-level alternative starts with `^`
(`/^(?:a|b)/` and `/(?:^a|^b)/` are anchored, `/^a|b/` is not) or when it has the sticky flag `y`. The `m` flag makes no
difference, because a tokenizer gets a single line. Not checked are regexes with the `g` flag, which are used to find every
match, other methods such as `test`, `search` and `matchAll`, imported regexes and `new RegExp(...)`, and code outside
`tokenizeLine`.

Patterns that can only match at the start anyway, such as `/.*/s` or `/.*(?=""")/s`, are reported too. The `^` costs nothing
there, it makes the rule that every token starts at the current position visible, and whether a pattern is safe without it is
easy to get wrong: `/./u` skips a line separator (U+2028) and matches the character after it.

Every regex is reported once, where it is defined. There is no automatic fix, because anchoring a regex changes which branch
of the tokenizer matches, and with it the tokens. The suggestion inserts the `^`, and wraps the pattern in `(?:...)` when it
has several alternatives.

## Best practices

The `best-practices` rules are general-purpose rules that are not specific to RPC, the virtual DOM or e2e tests. They ship in
the `@lvce-editor/eslint-plugin-rpc` package under their own `best-practices` namespace. The shared configuration registers
the namespace (also exported as `recommendedBestPractices`), so a rule can be turned on with one line.
`recommendedBestPracticesStrict` enables the rules that report too much existing code to be on by default:

```js
import * as config from '@lvce-editor/eslint-config'

export default [...config.default, ...config.recommendedBestPracticesStrict]
```

### Duplicate values of enum-like constants

`best-practices/no-duplicate-const-enum-values` is in the default config. Enum-like values are modules of numeric constants
that are imported as a namespace (`DiffType.RenderFocus`). `@typescript-eslint/no-duplicate-enum-values` does not apply to
them, so nothing else reports two members with the same number:

```ts
// DiffType.ts
export const RenderItems = 1
export const RenderCss = 2
export const RenderFocusContext = 4
export const RenderFocus = 5
export const RenderEditingIndex = 5
```

Code that compares a value with `DiffType.RenderFocus` also matches `DiffType.RenderEditingIndex`. Give every member a
value of its own. When a second name for the same member is intended, refer to that member instead of repeating the number:

```ts
export const FocusEditor = 12
export const FocusEditorText = FocusEditor
```

The later declaration is reported, and the message names the first member with that value. There is no autofix, because the
rule cannot know which value is free, or whether a second name is intended.

A module is checked when

- every top-level statement is `export const Name = <integer>` (also `-1`, `0x10`, `1 as const` and `Name: number = 1`),
  another name for an earlier member (`export const Name = OtherName`), or a type alias such as
  `export type LoadingState = typeof Idle | typeof Loading`,
- every name starts with an uppercase letter and more than half of the names have a lowercase letter, so `F16` and `ABNT_C1`
  are members next to PascalCase names, and
- at most a quarter of the constants repeat a value, which takes at least four constants.

Not checked, because equal values are normal there:

- string values, such as `IndexModified = 'M'` and `Modified = 'M'`
- modules with any other statement, such as an import, a function or a computed value (`File + DELTA_EDITING`)
- measurements and settings: camelCase names (`tableRowHeight = 24`), SCREAMING_SNAKE_CASE names (`MAX_WIDTH = 100`) and
  numbers that are not integers
- modules in which at least half of the names are names of measurements. Such a name ends in `Count`, `Delay`, `Duration`,
  `Gap`, `Height`, `Indent`, `Interval`, `Length`, `Limit`, `Margin`, `Padding`, `Radius`, `Size`, `Threshold`, `Timeout` or
  `Width` (`ScrollBarWidth`, `RetryDelay`), or starts with `Default`, `Max`, `Maximum`, `Min` or `Minimum` (`MaxItems`)
- modules whose file name is such a name (`Height.ts`, `FontSizes.ts`) or ends in `Config`, `Constants`, `Defaults`,
  `Dimensions`, `Metrics` or `Settings` (`ScrollBarConstants.ts`)

### Empty catch blocks

`best-practices/no-unexplained-empty-catch` is part of `recommendedBestPracticesStrict` only, because most repositories
have existing empty catch blocks. It reports a `catch` block without statements, and a `.catch(() => {})` callback with an
empty body, unless a comment inside the block gives a reason. ESLint's `no-empty` accepts any comment; this rule does not
accept a comment that only says that the error is ignored.

```js
try {
  await rm(path)
} catch {
  // ignore
}
await worker.dispose().catch(() => {})
```

Handle the error, or say why it is safe to ignore:

```js
try {
  await rm(path)
} catch {
  // The file may already have been removed.
}
await worker.dispose().catch(() => {
  // The worker may already be shutting down.
})
```

A comment gives no reason when it consists only of words such as `ignore`, `ignored`, `noop`, `no-op`, `do nothing`, `empty`,
`pass`, `swallow`, `suppress`, `skip`, `intentionally`, `error` or `exception`, for example `// ignore errors` or
`// intentionally empty`. Case and punctuation do not matter. Any other word makes the comment a reason, so
`// ignore: the file may already be deleted`, `// ignore invalid JSON` and `// already exited` are accepted; the rule does not
judge whether the reason is a good one. Comments for tools (`eslint-disable`, `istanbul ignore next`, `c8 ignore`, `@ts-...`)
do not count, and neither does a comment outside of a `catch` block, such as one above the `try` statement.

A one-line `.catch(() => {})` is also explained by the comment lines directly above its statement (no blank line in
between), or by a comment at the end of its line:

```js
// Notifications must not delay Git or turn a successful operation into an error.
void Promise.try(notify).catch(() => {})
```

A catch block with any statement is never reported, including `return []` and `return undefined`. Promise callbacks are only
checked in the form `x.catch(<function with an empty block body>)`: `.catch(() => undefined)`, `.catch(noop)` and
`.then(undefined, () => {})` are not reported. The rule also applies to test files. There is no autofix.

### Index truthiness

`best-practices/no-index-truthiness` is in the default config. It reports an index that is tested for truthiness. `0` is a
valid index, so such a check treats the first item like a missing one, and the result of a search is `-1` when nothing is
found, which is truthy.

```ts
const index = items.indexOf(item)
if (index) {
  // runs when the item was not found, but not for the first item
}
if (!state.focusedIndex) {
  return state
}
const selectedIndex = state.selectedIndex || -1
```

Compare explicitly, and use `??` for a default value:

```ts
const index = items.indexOf(item)
if (index !== -1) {
  // ...
}
if (state.focusedIndex === -1) {
  return state
}
const selectedIndex = state.selectedIndex ?? -1
```

The rule needs type information, so it only checks TypeScript files. A value is an index when its type is `number`,
`number | undefined` or `number | null` and it is

- a call of `indexOf`, `lastIndexOf`, `findIndex` or `findLastIndex`, or of `search` on a string,
- a `const` that is initialized with such a call, whatever its name is, or
- a variable or property with the name `index` or a name that ends in `Index`.

It is reported as the condition of `if`, `while`, `do`, `for` and `? :`, as the operand of `!`, as the argument of
`Boolean()`, as the left operand of `&&` and `||`, and as the right operand when that expression is itself a condition.

Not reported:

- comparisons (`index === -1`, `index >= 0`, `index !== undefined`) and `??`
- a default value of `0`, as in `selectedIndex || 0`, which keeps `0`
- an index of an iteration, which is never missing: `items.map((item, index) => (index ? ', ' : ''))`, the counter of a
  `for` loop and the keys of `for (const [index, item] of items.entries())`
- a check next to a comparison that decides what happens for `0`: `index && index > 0` and `index || index === 0`
- other numbers (`count`, `items.length`, `offset`, `line`, `column`), number literal types such as `0 | 1`, enums, `any` and
  `unknown`
- the result of other functions, for example `getFocusedIndex(state) || -1`

The rule does not know whether a check for `0` is intended: `if (!rowIndex)` for "is this the first row" is reported too.
Write `rowIndex === 0`. There is no autofix, because `!index` can stand for `index === -1`, `index === 0` or
`index === undefined`.

## .nvmrc version defaults

`nvmrc/valid-version` accepts `20.0.0` up to `26.15.1` by default, and `nvmrc/insecure-version` rejects releases affected by
CVE-2026-143945 (Node.js 26 below 26.15.1, fixed in 26.15.1) or CVE-2026-111497 (Node.js 22 below 22.23.4, 24 below 24.22.1,
and 26 below 26.12.1). The default maximum is a release that both rules accept, so `recommendedNvmrc` works without options.

## Deferred view callbacks

`virtual-dom/require-uid-guard-in-deferred-callback` is in `recommendedVirtualDom`. View workers keep per-view state keyed by a
`uid`, and a timer or promise callback can run after that view was disposed or replaced. The rule reports a callback passed to
`setTimeout`, `setInterval`, `requestAnimationFrame`, `requestIdleCallback`, `queueMicrotask`, `.then`, `.catch` or `.finally`
that passes a captured `uid` (or `editorUid`, `state.uid`) to a call without first checking it:

```ts
setTimeout(() => {
  if (!hasExplorerState(uid)) {
    return
  }
  void RendererWorker.invoke('Viewlet.executeViewletCommand', uid, 'updateGitIgnoredUris', uris)
})
```

An `if` that returns or throws counts as a guard when its test uses the uid, a value read from it (`const state = get(uid)`),
or a `generation`, `token`, `version`, `disposed`, `cancel` or `aborted` value. Calls like `timeouts.delete(uid)` and calls to a
function in the same file that checks its uid parameter first are allowed.

## Timers in views

`virtual-dom/no-uncleared-timer` is in the virtual-dom recommended config. Timers that outlive their view keep firing against
disposed state and keep their closures alive. It reports, per file:

- `setInterval(...)` whose handle is discarded, because the interval can never be cleared.
- `setInterval(...)` whose handle is stored when the file never calls `clearInterval`.
- `setTimeout(...)`, `requestAnimationFrame(...)` or `requestIdleCallback(...)` whose handle is stored in a module-scope
  variable, a property of a module-scope object, or a module-scope `Map`, `Set` or array, directly, through a local variable
  or inside an object literal. It is reported when the file never calls the matching `clearTimeout`, `cancelAnimationFrame`
  or `cancelIdleCallback`, or only calls it to reschedule, in the same function that starts the timer. Clear pending timers
  when the view is disposed, for example by iterating the collection in a `clear()` function.

`globalThis.`, `self.` and `window.` prefixes are matched too. One-shot timers whose handle is discarded or stays local are
not reported, and neither are handles passed to an imported module, which may clear them itself.

## GitHub Actions, tsconfig, .nvmrc and virtual-dom rules

| Rule                                               | Preset                        | Enforces                                                                                                                                                                                                            |
| -------------------------------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `github-actions/actions-lock`                      | `recommendedActions`          | `.github/workflows/actions.lock` exists and matches every `uses:` of the workflow. Works offline, so it doesn't check commits; use `gh actions-lock --verify` for that.                                             |
| `github-actions/cache-key-includes-arch`           | `recommendedActions`          | `node_modules` cache keys include `${{ runner.arch }}`, because `runner.os` is the same on x64 and arm runners. Auto-fix.                                                                                           |
| `github-actions/upload-artifact-if-no-files-found` | `recommendedActions`          | `actions/upload-artifact` sets `if-no-files-found: error`, so a wrong path fails instead of warning. Auto-fix.                                                                                                      |
| `github-actions/no-deprecated-actions`             | `recommendedActions`          | No archived actions such as `actions/upload-release-asset`. Extend the list with the `deprecated` option.                                                                                                           |
| `tsconfig/no-fallthrough-cases-in-switch`          | `recommendedTsconfig`         | `noFallthroughCasesInSwitch: true`.                                                                                                                                                                                 |
| `tsconfig/lib-replacement`                         | `recommendedTsconfig`         | `libReplacement: false`, so TypeScript doesn't look up `@typescript/lib-*` packages.                                                                                                                                |
| `tsconfig/consistent-option-casing`                | `recommendedTsconfig`         | Lowercase values for `target`, `module`, `moduleResolution`, `lib` and similar options, as `tsc --init` writes them. Auto-fix.                                                                                      |
| `tsconfig/no-unchecked-indexed-access`             | off, opt in                   | `noUncheckedIndexedAccess: true`. Off by default because adopting it usually needs many code changes.                                                                                                               |
| `nvmrc/format`                                     | `recommendedNvmrc`            | `.nvmrc` contains only the version, such as `26.15.1`, without a `v` prefix. Auto-fix.                                                                                                                              |
| `nvmrc/engines-match-nvmrc`                        | `recommendedNvmrc`            | The nearest `.nvmrc` version satisfies `package.json` `engines.node`, and the range doesn't allow Node.js older than `minimumVersion` (default `20.0.0`).                                                           |
| `virtual-dom/no-element-helper` (extended)         | `recommendedVirtualDom`       | No tree helpers that take a `VirtualDomElements.*` type: `element(...)`, and local `node(...)` / `Dom.node(...)` helpers. Build flat node arrays instead.                                                           |
| `virtual-dom/no-hardcoded-ui-strings`              | `recommendedVirtualDom`       | No string literals in `ariaLabel`, `title`, `placeholder`, `alt`, `text` and similar properties, or in `text(...)`. Use a strings module. Off in test files.                                                        |
| `virtual-dom/no-nondeterministic-render`           | `recommendedVirtualDom`       | No `Date.now()`, `new Date()`, `Math.random()`, `performance.now()` or `crypto.randomUUID()` in functions that build virtual-dom nodes. Off in test files.                                                          |
| `virtual-dom/no-conditional-aria-attribute`        | `recommendedVirtualDom`       | No `aria*` props inside conditional spreads (`...(disabled && { ariaDisabled: true })`): the renderer cannot remove them again. Always set the value instead.                                                       |
| `virtual-dom/no-autofocus`                         | `recommendedVirtualDom`       | No `autofocus` / `autoFocus` on virtual-dom nodes, also in a conditional spread. Chromium blocks it once an element has focus. Use focus commands.                                                                  |
| `virtual-dom/no-state-mutation`                    | `recommendedVirtualDom`       | No assignment, `++`/`--`, `delete`, `push`/`sort`/`splice`... or `Object.assign` on view state params. Old and new state must differ to re-render.                                                                  |
| `virtual-dom/no-discarded-state-result`            | `recommendedVirtualDom`       | No `await refresh(state)` as a statement when `refresh` returns a new `*State`: the new state is lost. Needs type information. Off in test files.                                                                   |
| `virtual-dom/states-import-matches-module`         | `recommendedVirtualDom`       | `import * as FindWidgetStates from '../CompletionStates/CompletionStates.ts'` must use the alias `CompletionStates`. Autofixable. `suffixes` option.                                                                |
| `virtual-dom/no-stale-render2-diff`                | `recommendedVirtualDom`       | No `States.set(uid, newState, newState)` in `render2` while rendering only the `diffResult` of the caller. Merge it with `Diff2.diff2(uid)` or recompute the diff.                                                  |
| `virtual-dom/no-any-state`                         | `recommendedVirtualDomStrict` | No `any` type on `state`, `oldState`, `newState`, `prevState`, `editor`, `oldEditor`, `newEditor` or `savedState` function parameters. Use the view's state type, or `unknown` for `savedState`. Off in test files. |
| `virtual-dom/no-unescaped-uid-in-class-name`       | `recommendedVirtualDom`       | No raw `uid` / `*Uid` in a class selector such as `.Search-${uid}`, or in a `className` variable / `get...ClassName` result. View uids can be fractional, which breaks the selector. Escape the uid first.          |

To opt in to `noUncheckedIndexedAccess`:

```js
import * as config from '@lvce-editor/eslint-config'

export default [
  ...config.default,
  ...config.recommendedTsconfig,
  {
    files: ['**/tsconfig.json'],
    rules: {
      'tsconfig/no-unchecked-indexed-access': 'error',
    },
  },
]
```
