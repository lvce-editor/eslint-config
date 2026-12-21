import type { Rule } from 'eslint'
import type * as ESTree from 'estree'

interface Member {
  readonly name: string
  readonly node: ESTree.VariableDeclarator
  // The number of `export const A = 1`. An alias (`export const B = A`) has no value of its own.
  readonly value: number | undefined
}

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow two enum-like constants with the same value in a module of numeric constants',
  },
  messages: {
    duplicateValue:
      '`{{name}}` has the same value as `{{other}}` ({{value}}), so the two cannot be told apart. Give `{{name}}` a value of its own, or write `export const {{name}} = {{other}}` when it is meant to be another name for `{{other}}`.',
  },
  schema: [],
  type: 'problem',
}

// In an enum a repeated value is an exception. A module in which more than a quarter of the constants repeat a value holds
// measurements or settings, where equal values are normal. This also means that a module needs four constants to be checked.
const maximumDuplicateShare = 0.25

// Enum members are written in PascalCase: `RenderFocus`. `F16` and `ABNT_C1` are accepted next to such names.
const upperCaseStartRegex = /^[A-Z]/

const lowerCaseRegex = /[a-z]/

// `ScrollBarWidth`, `RowHeight`, `RetryDelay`: sizes, durations and limits, of which two can have the same value.
const measurementWords = new Set([
  'Count',
  'Delay',
  'Duration',
  'Gap',
  'Height',
  'Indent',
  'Interval',
  'Length',
  'Limit',
  'Margin',
  'Padding',
  'Radius',
  'Size',
  'Threshold',
  'Timeout',
  'Width',
])

// `MaxItems`, `DefaultPort`
const measurementPrefixes = new Set(['Default', 'Max', 'Maximum', 'Min', 'Minimum'])

// The name of the module is part of the name of a member: `ScrollBarConstants.Right`, and also `Height.ListItem`.
const measurementModuleWords = new Set(['Config', 'Constants', 'Defaults', 'Dimensions', 'Metrics', 'Settings'])

// The words of a name: `ScrollBarWidth`, and for a file also `scrollBarWidth` and `scroll-bar-width`.
const wordRegex = /[A-Za-z][a-z\d]*/g

const getWords = (name: string): readonly string[] => {
  const words = name.match(wordRegex) ?? []
  return words.map((word) => word[0].toUpperCase() + word.slice(1))
}

const isMeasurementWord = (word: string): boolean => {
  return measurementWords.has(word) || (word.endsWith('s') && measurementWords.has(word.slice(0, -1)))
}

const isMeasurementName = (name: string): boolean => {
  const words = getWords(name)
  const lastWord = words.at(-1)
  if (lastWord === undefined) {
    return false
  }
  return isMeasurementWord(lastWord) || (words.length > 1 && measurementPrefixes.has(words[0]))
}

// The file name without directories and extensions.
const getModuleName = (filename: string): string => {
  const start = Math.max(filename.lastIndexOf('/'), filename.lastIndexOf('\\')) + 1
  const [moduleName] = filename.slice(start).split('.', 1)
  return moduleName
}

const isMeasurementModuleName = (moduleName: string): boolean => {
  const lastWord = getWords(moduleName).at(-1) ?? ''
  return isMeasurementName(moduleName) || measurementModuleWords.has(lastWord)
}

const isTypeAlias = (node: ESTree.Node | null | undefined): boolean => {
  return (node?.type as string | undefined) === 'TSTypeAliasDeclaration'
}

// `1 as const`
const unwrap = (node: ESTree.Expression): ESTree.Expression => {
  const type = node.type as string
  if (type === 'TSAsExpression' || type === 'TSSatisfiesExpression') {
    return unwrap((node as unknown as { readonly expression: ESTree.Expression }).expression)
  }
  return node
}

const getNumber = (node: ESTree.Expression): number | undefined => {
  if (node.type === 'Literal' && typeof node.value === 'number') {
    return node.value
  }
  if (node.type === 'UnaryExpression' && node.operator === '-' && node.argument.type === 'Literal' && typeof node.argument.value === 'number') {
    return -node.argument.value
  }
  return undefined
}

const getMember = (node: ESTree.VariableDeclarator, names: ReadonlySet<string>): Member | undefined => {
  if (node.id.type !== 'Identifier' || !node.init || !upperCaseStartRegex.test(node.id.name)) {
    return undefined
  }
  const { name } = node.id
  const init = unwrap(node.init)
  // `export const FocusEditorText = FocusEditor` is another name for a member.
  if (init.type === 'Identifier') {
    return names.has(init.name) ? { name, node, value: undefined } : undefined
  }
  const value = getNumber(init)
  // Enum values are integers. `0.75` is a measurement.
  if (value === undefined || !Number.isSafeInteger(value)) {
    return undefined
  }
  return { name, node, value }
}

// The members of the module, or `undefined` when it has a statement that is not `export const Name = <integer>`,
// `export const Name = <member>` or a type alias.
const getMembers = (program: ESTree.Program): readonly Member[] | undefined => {
  const members: Member[] = []
  const names = new Set<string>()
  for (const statement of program.body) {
    if (isTypeAlias(statement)) {
      continue
    }
    if (statement.type !== 'ExportNamedDeclaration') {
      return undefined
    }
    const { declaration } = statement
    if (isTypeAlias(declaration)) {
      continue
    }
    if (declaration?.type !== 'VariableDeclaration' || declaration.kind !== 'const') {
      return undefined
    }
    for (const declarator of declaration.declarations) {
      const member = getMember(declarator, names)
      if (!member) {
        return undefined
      }
      members.push(member)
      names.add(member.name)
    }
  }
  return members
}

const isMeasurementModule = (filename: string, members: readonly Member[]): boolean => {
  if (isMeasurementModuleName(getModuleName(filename))) {
    return true
  }
  const measurementCount = members.filter((member) => isMeasurementName(member.name)).length
  return measurementCount * 2 >= members.length
}

// A module of SCREAMING_SNAKE_CASE constants has no name with a lowercase letter.
const hasEnumNames = (members: readonly Member[]): boolean => {
  const pascalCaseCount = members.filter((member) => lowerCaseRegex.test(member.name)).length
  return pascalCaseCount * 2 > members.length
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  return {
    Program(node): void {
      const members = getMembers(node)
      if (!members || !hasEnumNames(members) || isMeasurementModule(context.filename, members)) {
        return
      }
      const firstByValue = new Map<number, Member>()
      const duplicates: { readonly first: Member; readonly member: Member; readonly value: number }[] = []
      let count = 0
      for (const member of members) {
        const { value } = member
        if (value === undefined) {
          continue
        }
        count++
        const first = firstByValue.get(value)
        if (first) {
          duplicates.push({ first, member, value })
        } else {
          firstByValue.set(value, member)
        }
      }
      if (duplicates.length > count * maximumDuplicateShare) {
        return
      }
      for (const { first, member, value } of duplicates) {
        context.report({
          data: {
            name: member.name,
            other: first.name,
            value: String(value),
          },
          messageId: 'duplicateValue',
          node: member.node,
        })
      }
    },
  }
}
