import { RuleTester } from 'eslint'
import tseslint from 'typescript-eslint'
import * as rule from '../src/rules/no-any-state.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 'latest',
    parser: tseslint.parser,
    sourceType: 'module',
  },
})

ruleTester.run('no-any-state', rule, {
  invalid: [
    {
      code: `export const focusNext = (state: any) => { return { ...state, focusedIndex: state.focusedIndex + 1 } }`,
      errors: [
        {
          column: 34,
          data: { name: 'state' },
          endColumn: 37,
          endLine: 1,
          line: 1,
          messageId: 'noAnyState',
        },
      ],
    },
    {
      code: `export const handleSashPointerMove = (state: any, eventX: any, eventY: any) => state`,
      errors: [{ column: 46, data: { name: 'state' }, messageId: 'noAnyState' }],
    },
    {
      code: `export const cursorDown = (editor: any): any => { return editor }`,
      errors: [{ column: 36, data: { name: 'editor' }, messageId: 'noAnyState' }],
    },
    {
      code: `export const updateWidget = (editor: any, widgetId: number, newState: any): any => { return editor }`,
      errors: [
        { column: 38, data: { name: 'editor' }, messageId: 'noAnyState' },
        { column: 71, data: { name: 'newState' }, messageId: 'noAnyState' },
      ],
    },
    {
      code: `export const renderFocus = { apply: (oldState: any, newState: any) => [], isEqual: (oldState: any, newState: any) => oldState.focused === newState.focused }`,
      errors: [
        { data: { name: 'oldState' }, messageId: 'noAnyState' },
        { data: { name: 'newState' }, messageId: 'noAnyState' },
        { data: { name: 'oldState' }, messageId: 'noAnyState' },
        { data: { name: 'newState' }, messageId: 'noAnyState' },
      ],
    },
    {
      code: `export const isEqual = (prevState: any, newState: SearchState) => prevState.value === newState.value`,
      errors: [{ data: { name: 'prevState' }, messageId: 'noAnyState' }],
    },
    {
      code: `export const hasChanged = (oldEditor: any, newEditor: any) => oldEditor.lines !== newEditor.lines`,
      errors: [
        { data: { name: 'oldEditor' }, messageId: 'noAnyState' },
        { data: { name: 'newEditor' }, messageId: 'noAnyState' },
      ],
    },
    {
      code: `export function dispose(state: any): any { return state }`,
      errors: [{ column: 32, data: { name: 'state' }, messageId: 'noAnyState' }],
    },
    {
      code: `export async function loadContent(editorUid: number, state: any, position: any) { return state }`,
      errors: [{ data: { name: 'state' }, messageId: 'noAnyState' }],
    },
    {
      code: `export const dispose = function (state: any) { return state }`,
      errors: [{ data: { name: 'state' }, messageId: 'noAnyState' }],
    },
    {
      code: `export const Commands = { focusNext(state: any) { return state } }`,
      errors: [{ data: { name: 'state' }, messageId: 'noAnyState' }],
    },
    {
      code: `class Viewlet { resize(state: any, dimensions: Dimensions) { return state } }`,
      errors: [{ data: { name: 'state' }, messageId: 'noAnyState' }],
    },
    {
      code: `export const wrap = (fn: Fn) => { const wrapped = async (state: any, ...args: readonly any[]) => fn(state, ...args); return wrapped }`,
      errors: [{ data: { name: 'state' }, messageId: 'noAnyState' }],
    },
    {
      code: `export const create = (state: any = {}) => state`,
      errors: [{ column: 31, data: { name: 'state' }, messageId: 'noAnyState' }],
    },
    {
      code: `export const render = (state?: any) => state`,
      errors: [{ data: { name: 'state' }, messageId: 'noAnyState' }],
    },
    {
      code: `export const render = (state: Readonly<any>) => state`,
      errors: [{ column: 31, data: { name: 'state' }, endColumn: 44, messageId: 'noAnyState' }],
    },
    {
      code: `export const render = (state: any | undefined) => state`,
      errors: [{ column: 31, data: { name: 'state' }, endColumn: 46, messageId: 'noAnyState' }],
    },
    {
      code: `export const loadContent = async (state: ExplorerState, savedState: any): Promise<ExplorerState> => state`,
      errors: [
        {
          column: 69,
          data: { name: 'savedState' },
          endColumn: 72,
          messageId: 'noAnySavedState',
          suggestions: [
            {
              messageId: 'useUnknown',
              output: `export const loadContent = async (state: ExplorerState, savedState: unknown): Promise<ExplorerState> => state`,
            },
          ],
        },
      ],
    },
    {
      code: `export const getRestoredDeltaY = (savedState: any): number => savedState?.deltaY ?? 0`,
      errors: [
        {
          data: { name: 'savedState' },
          messageId: 'noAnySavedState',
          suggestions: [
            {
              messageId: 'useUnknown',
              output: `export const getRestoredDeltaY = (savedState: unknown): number => savedState?.deltaY ?? 0`,
            },
          ],
        },
      ],
    },
    {
      code: `export const getSavedRoot = (savedState: any | undefined, workspaceUri = ''): string => workspaceUri`,
      errors: [
        {
          data: { name: 'savedState' },
          messageId: 'noAnySavedState',
          suggestions: [
            {
              messageId: 'useUnknown',
              output: `export const getSavedRoot = (savedState: unknown, workspaceUri = ''): string => workspaceUri`,
            },
          ],
        },
      ],
    },
    {
      code: `export const loadContent = (state: any, savedState: any) => state`,
      errors: [
        { data: { name: 'state' }, messageId: 'noAnyState' },
        {
          data: { name: 'savedState' },
          messageId: 'noAnySavedState',
          suggestions: [{ messageId: 'useUnknown', output: `export const loadContent = (state: any, savedState: unknown) => state` }],
        },
      ],
    },
  ],
  valid: [
    `export const focusNext = (state: ExplorerState): ExplorerState => state`,
    `export const focusNext = (state: Readonly<ExplorerState>) => state`,
    `export const cursorDown = (editor: EditorState) => editor`,
    `export const isEqual = (oldState: SearchState, newState: SearchState) => oldState.value === newState.value`,
    `export const loadContent = (state: ExplorerState, savedState: unknown) => state`,
    `export const loadContent = (state: ExplorerState, savedState: SavedState | undefined) => state`,
    // No annotation: plain JavaScript, or a contextually typed function.
    `export const focusNext = (state) => state`,
    `export const focusNext: Command = (state) => state`,
    `export const loadContent = (state, savedState) => state`,
    // Generic state
    `export const wrap = <T>(state: T) => state`,
    `export const wrap = <T extends object>(state: Readonly<T>) => state`,
    `export const render = (state: unknown) => state`,
    `export const render = (state: object) => state`,
    `export const render = (state: Record<string, any>) => state`,
    `export const render = (state: Partial<any>) => state`,
    // A list is not the state of one view.
    `export const render = (state: any[]) => state`,
    `export const render = (state: readonly any[]) => state`,
    `export const render = (state: Promise<any>) => state`,
    // Other parameter names
    `export const handleClick = (event: any) => event`,
    `export const resize = (state: TerminalState, columns: any, rows: any) => state`,
    `export const tokenizeLine = (line: string, lineState: any) => lineState`,
    `export const restore = (savedStates: any) => savedStates`,
    `export const create = (initialState: any) => initialState`,
    `export const getEditor = (editorOrUid: any) => editorOrUid`,
    `export const getStates = (states: any) => states`,
    `export const noop = (_state: any) => {}`,
    `export const getState = (stateId: any) => stateId`,
    // Variables, properties and return types are not parameters.
    `export const state: any = { ipc: undefined }`,
    `const editor: any = getEditor()`,
    `export const getState = (uid: number): any => States.get(uid)`,
    `interface Change { readonly newState: any; readonly oldState: any }`,
    `class Widget { state: any }`,
    // Function types have no body to check.
    `export interface Api { 'FindWidget.focusNext': (state: any) => Promise<any> }`,
    `type Render = (oldState: any, newState: any) => readonly any[]`,
    `export interface Viewlet { dispose(state: any): void }`,
    `declare function dispose(state: any): void`,
    // An inline callback names an item of a list.
    `const rows = report.editors.map((editor: any) => editor.name)`,
    `Object.values(states).forEach((state: any) => { dispose(state) })`,
    `const promise = new Promise((state: any) => state)`,
    // Destructured parameters
    `export const render = ({ state }: any) => state`,
    `export const render = ([state]: any) => state`,
    `export const render = (...state: any) => state`,
  ],
})
