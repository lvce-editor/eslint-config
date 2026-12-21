import { RuleTester } from 'eslint'
import tseslint from 'typescript-eslint'
import * as rule from '../src/rules/no-duplicate-const-enum-values.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 2022,
    sourceType: 'module',
  },
})

const typescriptRuleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 2022,
    parser: tseslint.parser,
    sourceType: 'module',
  },
})

const duplicate = (name: string, other: string, value: number, line: number): object => ({
  data: { name, other, value: String(value) },
  line,
  messageId: 'duplicateValue',
})

const valid = [
  // every member has a value of its own
  `
export const RenderItems = 1
export const RenderCss = 2
export const RenderIncremental = 3
export const RenderFocusContext = 4
export const RenderFocus = 5
export const RenderEditingIndex = 6
`,
  `
export const None = -1
export const Change = 1
export const Add = 2
export const Remove = 0
`,
  // another name for a member refers to that member
  `
export const Empty = 0
export const FocusEditor = 12
export const FocusEditorRename = 11
export const FocusEditorText = FocusEditor
export const FocusExplorer = 13
`,
  `
export const MethodNotAllowed = 405
export const NotFound = 404
export const NotModified = 304
export const Unchanged = NotModified
export const Cached = Unchanged
export const Ok = 200
`,
  // not only numeric constants
  `
export const NodeWorker = 1
export const NodeForkedProcess = 2
export const ElectronUtilityProcess = 3
export const ElectronMessagePort = 3
export const WebSocket = 6

export const Auto = () => {
  return NodeWorker
}
`,
  `
import { DELTA_EDITING } from '../DeltaEditing/DeltaEditing.ts'

export const File = 7
export const Directory = 3
export const DirectoryExpanded = 4
export const Symlink = 4
export const EditingFile = File + DELTA_EDITING
`,
  `
export const Web = 1
export const Electron = 2
export const Remote = 3
export const Test = 3
export const Names = ['web', 'electron', 'remote', 'test']
`,
  `
const Web = 1
const Electron = 2
const Remote = 3
const Test = 3
export { Electron, Remote, Test, Web }
`,
  `
export let Web = 1
export let Electron = 2
export let Remote = 3
export let Test = 3
`,
  `
export const Web = 1
export const Electron = 2
export const Remote = 3
export const Test = 3
export default Web
`,
  // a name that does not refer to a member
  `
export const Web = 1
export const Electron = 2
export const Remote = 3
export const Test = 3
export const Unknown = Infinity
`,
  `
export const Web = 1
export const Electron = 2
export const Remote = 3
export const Test = 3
export const Unknown = Later
export const Later = 4
`,
  // string values: two names can stand for the same string
  `
export const IndexModified = 'M'
export const Modified = 'M'
export const IndexAdded = 'A'
export const IndexDeleted = 'D'
export const Deleted = 'D'
`,
  `
export const Web = 1
export const Electron = 2
export const Remote = 3
export const Test = 3
export const Name = 'platform'
`,
  // measurements and settings: camelCase names
  `
export const devtoolsTableHeaderHeight = 24
export const devtoolsTableRowHeight = 28
export const devtoolsTableScrollBarWidth = 12
export const devtoolsTableSummaryHeight = 24
export const minimumDevtoolsTableScrollBarHeight = 20
`,
  `
export const first = 1
export const second = 2
export const third = 3
export const fourth = 3
`,
  `
export const Web = 1
export const Electron = 2
export const Remote = 3
export const Test = 3
export const defaultPlatform = 3
`,
  // measurements and settings: SCREAMING_SNAKE_CASE names
  `
export const MAX_WIDTH = 100
export const MIN_WIDTH = 10
export const MAX_HEIGHT = 200
export const MIN_HEIGHT = 100
export const PADDING = 4
`,
  `
export const STATUS_OFF = 0
export const STATUS_LOADING = 1
export const STATUS_RUNNING = 2
export const STATUS_ERROR = 2
`,
  `
export const A = 1
export const B = 2
export const C = 3
export const D = 3
`,
  // measurements: names that end in a unit
  `
export const ScrollBarWidth = 44
export const ScrollBarRight = 2
export const HorizontalScrollBarHeight = 10
export const MinimumHorizontalThumbWidth = 20
export const MinimumVerticalThumbHeight = 20
`,
  `
export const MaxItems = 100
export const MaxLines = 100
export const DefaultPort = 3000
export const RetryDelay = 500
export const Retries = 3
`,
  // measurements: numbers that are not integers
  `
export const Thin = 0.5
export const Normal = 1
export const Wide = 2
export const Large = 2
`,
  // a module in which values repeat often is not an enum
  `
export const Small = 1
export const Medium = 2
export const Large = 2
`,
  `
export const ShowLineNumbers = 1
export const ShowMinimap = 0
export const WordWrap = 0
export const FormatOnSave = 1
`,
  `
export const ListItem = 22
export const TreeItem = 22
export const ActivityBarItem = 48
export const CompletionItem = 20
export const StatusBarItem = 20
export const TitleBarItem = 30
export const TabItem = 35
`,
  // big integers
  `
export const Web = 1n
export const Electron = 2n
export const Remote = 3n
export const Test = 3n
`,
  // other declarations
  `
export const { Web, Electron, Remote, Test } = { Electron: 2, Remote: 3, Test: 3, Web: 1 }
`,
  `
export const Web = 1
export const Electron = 2
export const Remote = 3
export const Test = +3
`,
  `
export const Web = 1
export const Electron = 2
export const Remote = 3
export const Test = Remote + 0
`,
  ``,
]

const validByFilename = [
  // the name of the module says that the constants are measurements
  {
    code: `
export const ListItem = 22
export const TreeItem = 22
export const ActivityBarItem = 48
export const CompletionItem = 20
`,
    filename: '/test/src/parts/Height/Height.js',
  },
  {
    code: `
export const Small = 10
export const Normal = 13
export const Editor = 13
export const Large = 20
`,
    filename: String.raw`C:\test\src\parts\FontSize\FontSize.ts`,
  },
  {
    code: `
export const Short = 1000
export const Medium = 5000
export const Request = 5000
export const Long = 30000
`,
    filename: '/test/src/parts/Timeouts/Timeouts.test.ts',
  },
  {
    code: `
export const Right = 2
export const Top = 2
export const Bottom = 4
export const Left = 8
`,
    filename: '/test/src/parts/ScrollBarConstants/ScrollBarConstants.ts',
  },
  {
    code: `
export const Right = 2
export const Top = 2
export const Bottom = 4
export const Left = 8
`,
    filename: '/test/src/scroll-bar-metrics.js',
  },
  {
    code: `
export const Right = 2
export const Top = 2
export const Bottom = 4
export const Left = 8
`,
    filename: '/test/src/constants.ts',
  },
  {
    code: `
export const Editor = 100
export const Terminal = 100
export const Search = 200
export const Output = 500
`,
    filename: '/test/src/maxLines.ts',
  },
]

const invalid = [
  // collisions taken from lvce-editor repositories
  {
    code: `
export const RenderItems = 1
export const RenderCss = 2
export const RenderIncremental = 3
export const RenderFocusContext = 4
export const RenderFocus = 5
export const RenderEditingIndex = 5
export const RenderValue = 8
export const RenderSelection = 9
`,
    errors: [duplicate('RenderEditingIndex', 'RenderFocus', 5, 7)],
  },
  {
    code: `
export const Uninitialized = 1
export const Idle = 2
export const Disabled = 3
export const CheckingForUpdates = 3
export const AvailableForDownload = 4
export const Downloading = 5
`,
    errors: [duplicate('CheckingForUpdates', 'Disabled', 3, 5)],
  },
  {
    code: `
export const Success = 0
export const GeneralError = 1
export const MisuseOfShellBuiltins = 2
export const CommandCannotExecute = 126
export const CommandNotFound = 127
export const InvalidExitArgument = 128
export const FatalError = 128
export const TerminatedByCtrlC = 130
export const OutOfRange = 255
`,
    errors: [duplicate('FatalError', 'InvalidExitArgument', 128, 8)],
  },
  // members that are not next to each other
  {
    code: `
export const Audio = 0
export const Button = 1
export const Col = 2
export const ColGroup = 3
export const Div = 4
export const H1 = 5
export const Root = 0
`,
    errors: [duplicate('Root', 'Audio', 0, 8)],
  },
  // names without a lowercase letter next to PascalCase names
  {
    code: `
export const Backspace = 1
export const Tab = 2
export const Enter = 3
export const Escape = 8
export const Space = 9
export const PageUp = 10
export const PageDown = 11
export const F15 = 71
export const F16 = 72
export const F17 = 72
export const F18 = 74
export const OEM_8 = 94
export const ABNT_C1 = 113
`,
    errors: [duplicate('F17', 'F16', 72, 11)],
  },
  // the smallest module that is checked
  {
    code: `
export const Web = 1
export const Electron = 2
export const Remote = 3
export const Test = 3
`,
    errors: [duplicate('Test', 'Remote', 3, 5)],
  },
  // the first member with the value is named
  {
    code: `
export const None = 0
export const Loading = 1
export const Ready = 2
export const Failed = 3
export const Cancelled = 4
export const Disposed = 5
export const Closed = 5
export const Removed = 5
`,
    errors: [duplicate('Closed', 'Disposed', 5, 8), duplicate('Removed', 'Disposed', 5, 9)],
  },
  // negative numbers and other notations
  {
    code: `
export const LessThan = -1
export const Equal = 0
export const GreaterThan = 1
export const Unknown = -1
`,
    errors: [duplicate('Unknown', 'LessThan', -1, 5)],
  },
  {
    code: `
export const None = 0
export const Ctrl = 0x10
export const Alt = 0x20
export const Shift = 16
`,
    errors: [duplicate('Shift', 'Ctrl', 16, 5)],
  },
  {
    code: `
export const None = 0
export const Zero = -0
export const One = 1
export const Two = 2
`,
    errors: [duplicate('Zero', 'None', 0, 3)],
  },
  // a module with another name for a member is still checked
  {
    code: `
export const Empty = 0
export const FocusEditor = 12
export const FocusEditorRename = 11
export const FocusEditorText = FocusEditor
export const FocusExplorer = 13
export const FocusSearch = 12
`,
    errors: [duplicate('FocusSearch', 'FocusEditor', 12, 7)],
  },
  // several declarations in one statement
  {
    code: `
export const Web = 1,
  Electron = 2
export const Remote = 3,
  Test = 3
`,
    errors: [duplicate('Test', 'Remote', 3, 5)],
  },
  // some names that look like measurements
  {
    code: `
export const WindowWidth = 0
export const WindowHeight = 1
export const MainVisible = 2
export const MainTop = 3
export const MainLeft = 4
export const SideBarVisible = 4
`,
    errors: [duplicate('SideBarVisible', 'MainLeft', 4, 7)],
  },
  {
    code: `
export const Ok = 0
export const NotEqual = 1
export const Timeout = 2
export const Other = 2
`,
    errors: [duplicate('Other', 'Timeout', 2, 5)],
  },
]

const invalidByFilename = [
  {
    code: `
export const Text = 1
export const Code = 2
export const Link = 7
export const CodeList = 7
`,
    errors: [duplicate('CodeList', 'Link', 7, 5)],
    filename: '/test/src/parts/TableCellType/TableCellType.ts',
  },
  {
    code: `
export const Text = 1
export const Code = 2
export const Link = 7
export const CodeList = 7
`,
    errors: [duplicate('CodeList', 'Link', 7, 5)],
    filename: String.raw`C:\test\src\parts\Resize\DomEventListenerFunctions.js`,
  },
  {
    code: `
export const Text = 1
export const Code = 2
export const Link = 7
export const CodeList = 7
`,
    errors: [duplicate('CodeList', 'Link', 7, 5)],
    filename: '/test/constants/src/table-cell-type.ts',
  },
]

const typescriptValid = [
  `
export const Idle = 1 as const
export const Loading = 2 as const
export const Loaded = 3 as const
export const Failed = 4 as const

export type LoadingState = typeof Idle | typeof Loading | typeof Loaded | typeof Failed
`,
  `
export const EmbedsProcess: number = 2
export const MainProcess: number = -5
export const SearchProcess: number = 13
export const SharedProcess: number = 1
export const Renderer: number = SharedProcess
`,
  // not only numeric constants
  `
export const Idle = 1
export const Loading = 2
export const Loaded = 3
export const Failed = 3

export interface LoadingState {
  readonly type: number
}
`,
  `
export const Idle = 1
export const Loading = 2
export const Loaded = 3
export const Failed = 3

export enum Other {
  A,
  B,
}
`,
  `
export const Idle = 1
export const Loading = 2
export const Loaded = 3
export const Failed = Loaded as number
export const Aborted = Missing!
`,
]

const typescriptInvalid = [
  {
    code: `
export const Idle = 1
export const Loading = 2
export const Loaded = 3
export const Binary = 4
export const Failed = 4

export type LoadingState = typeof Idle | typeof Loading | typeof Loaded | typeof Binary | typeof Failed
`,
    errors: [duplicate('Failed', 'Binary', 4, 6)],
  },
  {
    code: `
type LoadingState = number

export const Idle: LoadingState = 1
export const Loading: LoadingState = 2
export const Loaded: LoadingState = 3
export const Failed: LoadingState = 3
`,
    errors: [duplicate('Failed', 'Loaded', 3, 7)],
  },
  {
    code: `
export const Text = 1 as const
export const Icon = 2 as const
export const Progress = 3 as const
export const Badge = 3 satisfies number
`,
    errors: [duplicate('Badge', 'Progress', 3, 5)],
  },
  {
    code: `
export const EmbedsProcess: number = 2
export const MainProcess: number = -5
export const SearchProcess: number = 13
export const SharedProcess: number = 2
`,
    errors: [duplicate('SharedProcess', 'EmbedsProcess', 2, 5)],
  },
]

ruleTester.run('no-duplicate-const-enum-values', rule, {
  invalid: [...invalid, ...invalidByFilename],
  valid: [...valid, ...validByFilename],
})

typescriptRuleTester.run('no-duplicate-const-enum-values', rule, {
  invalid: [...invalid, ...invalidByFilename, ...typescriptInvalid],
  valid: [...valid, ...validByFilename, ...typescriptValid],
})
