import { existsSync, readFileSync, type Stats, statSync } from 'node:fs'
import { dirname, isAbsolute, join } from 'node:path'
import ts from 'typescript'

export interface CommandMap {
  // Full command ids, for example `SourceControl.acceptInput`.
  readonly commands: ReadonlySet<string>
  // Command ids without their prefix, for example `acceptInput`.
  readonly methods: ReadonlySet<string>
  // Prefixes as returned by `normalizePrefix`.
  readonly prefixes: ReadonlySet<string>
}

export interface SplitCommand {
  readonly method: string
  readonly prefix: string
}

interface CacheEntry {
  readonly commandMap: CommandMap | undefined
  readonly mtimeMs: number
  readonly size: number
}

const commandMapVariableName = 'commandMap'

const maxSuggestionDistance = 2

const objectMutationMethods = new Set(['assign', 'defineProperties', 'defineProperty'])

// Commands that the renderer worker adds to the commands of a view itself, so they are in no command map.
const rendererCommands = new Set(['focus', 'hotReload'])

// Parsed command maps by file path. Entries are checked against the modification time and size of the
// file on every lookup, so a long-running ESLint server never answers from a stale command map.
const cache = new Map<string, CacheEntry>()

// The view id `Source Control` and the command map prefix `SourceControl` are the same prefix.
export const normalizePrefix = (prefix: string): string => {
  return prefix.replaceAll(' ', '').toLowerCase()
}

// `SourceControl.acceptInput` -> prefix `SourceControl`, method `acceptInput`
export const splitCommand = (command: string): SplitCommand | undefined => {
  const dotIndex = command.indexOf('.')
  if (dotIndex <= 0 || dotIndex === command.length - 1) {
    return undefined
  }
  return {
    method: command.slice(dotIndex + 1),
    prefix: command.slice(0, dotIndex),
  }
}

const unwrapExpression = (expression: ts.Expression): ts.Expression => {
  let current = expression
  while (
    ts.isParenthesizedExpression(current) ||
    ts.isAsExpression(current) ||
    ts.isSatisfiesExpression(current) ||
    ts.isTypeAssertionExpression(current) ||
    ts.isNonNullExpression(current)
  ) {
    current = current.expression
  }
  return current
}

const getTopLevelConstants = (sourceFile: ts.SourceFile): ReadonlyMap<string, ts.Expression> => {
  const constants = new Map<string, ts.Expression>()
  for (const statement of sourceFile.statements) {
    if (!ts.isVariableStatement(statement) || !(statement.declarationList.flags & ts.NodeFlags.Const)) {
      continue
    }
    for (const declaration of statement.declarationList.declarations) {
      if (ts.isIdentifier(declaration.name) && declaration.initializer) {
        constants.set(declaration.name.text, declaration.initializer)
      }
    }
  }
  return constants
}

const getStaticKey = (name: ts.PropertyName): string | undefined => {
  if (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNoSubstitutionTemplateLiteral(name) || ts.isNumericLiteral(name)) {
    return name.text
  }
  if (ts.isComputedPropertyName(name) && (ts.isStringLiteral(name.expression) || ts.isNoSubstitutionTemplateLiteral(name.expression))) {
    return name.expression.text
  }
  return undefined
}

// Collects the keys of an object literal. A spread of another object literal constant of the same file is followed.
// Returns false when a key cannot be known without running the code: computed keys and any other spread.
const collectKeys = (expression: ts.Expression, constants: ReadonlyMap<string, ts.Expression>, keys: string[], visited: Set<string>): boolean => {
  const object = unwrapExpression(expression)
  if (!ts.isObjectLiteralExpression(object)) {
    return false
  }
  for (const property of object.properties) {
    if (ts.isSpreadAssignment(property)) {
      const target = unwrapExpression(property.expression)
      if (!ts.isIdentifier(target) || visited.has(target.text)) {
        return false
      }
      const initializer = constants.get(target.text)
      if (!initializer) {
        return false
      }
      visited.add(target.text)
      if (!collectKeys(initializer, constants, keys, visited)) {
        return false
      }
      continue
    }
    const key = getStaticKey(property.name)
    if (key === undefined) {
      return false
    }
    keys.push(key)
  }
  return true
}

const createCommandMap = (keys: readonly string[]): CommandMap => {
  const commands = new Set<string>()
  const methods = new Set<string>()
  const prefixes = new Set<string>()
  for (const key of keys) {
    commands.add(key)
    const split = splitCommand(key)
    if (split) {
      methods.add(split.method)
      prefixes.add(normalizePrefix(split.prefix))
    } else {
      methods.add(key)
    }
  }
  return { commands, methods, prefixes }
}

const isReference = (node: ts.Node, names: ReadonlySet<string>): boolean => {
  return ts.isIdentifier(node) && names.has(node.text)
}

const isPropertyOf = (node: ts.Node, names: ReadonlySet<string>): boolean => {
  return (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) && isReference(node.expression, names)
}

const isAssignment = (node: ts.BinaryExpression): boolean => {
  const { kind } = node.operatorToken
  return kind >= ts.SyntaxKind.FirstAssignment && kind <= ts.SyntaxKind.LastAssignment
}

const isObjectMutationCall = (node: ts.CallExpression, names: ReadonlySet<string>): boolean => {
  const { arguments: args, expression } = node
  return (
    args.length > 0 &&
    isReference(args[0], names) &&
    ts.isPropertyAccessExpression(expression) &&
    ts.isIdentifier(expression.expression) &&
    expression.expression.text === 'Object' &&
    objectMutationMethods.has(expression.name.text)
  )
}

// `commandMap[key] = value`, `delete commandMap[key]` and `Object.assign(commandMap, other)` change the keys at runtime.
const hasMutation = (node: ts.Node, names: ReadonlySet<string>): boolean => {
  if (ts.isBinaryExpression(node) && isAssignment(node) && isPropertyOf(node.left, names)) {
    return true
  }
  if (ts.isDeleteExpression(node) && isPropertyOf(node.expression, names)) {
    return true
  }
  if (ts.isCallExpression(node) && isObjectMutationCall(node, names)) {
    return true
  }
  return ts.forEachChild(node, (child) => hasMutation(child, names)) === true
}

// Whether a view has the command `method`, for example `acceptInput`.
export const hasMethod = (commandMap: CommandMap, method: string): boolean => {
  return commandMap.methods.has(method) || rendererCommands.has(method)
}

const parseCommandMap = (text: string): CommandMap | undefined => {
  const sourceFile = ts.createSourceFile('CommandMap.ts', text, ts.ScriptTarget.Latest, false, ts.ScriptKind.TS)
  const constants = getTopLevelConstants(sourceFile)
  const initializer = constants.get(commandMapVariableName)
  if (!initializer) {
    return undefined
  }
  const keys: string[] = []
  // The command map and the constants that are spread into it.
  const names = new Set([commandMapVariableName])
  if (!collectKeys(initializer, constants, keys, names) || hasMutation(sourceFile, names)) {
    return undefined
  }
  return createCommandMap(keys)
}

const readCommandMap = (path: string): CommandMap | undefined => {
  try {
    return parseCommandMap(readFileSync(path, 'utf8'))
  } catch {
    return undefined
  }
}

const loadCommandMap = (path: string, mtimeMs: number, size: number): CommandMap | undefined => {
  const cached = cache.get(path)
  if (cached?.mtimeMs === mtimeMs && cached.size === size) {
    return cached.commandMap
  }
  const commandMap = readCommandMap(path)
  cache.set(path, { commandMap, mtimeMs, size })
  return commandMap
}

const getStats = (path: string): Stats | undefined => {
  try {
    return statSync(path, { throwIfNoEntry: false })
  } catch {
    // for example a virtual file name of a code block: `README.md/0_0.ts`
    return undefined
  }
}

// For `src/parts/GetKeyBindings/GetKeyBindings.ts` the command map is `src/parts/CommandMap/CommandMap.ts`.
// Every directory up to the package root is tried, so files in `src` or in nested folders find it as well.
const getCandidates = (directory: string): readonly string[] => {
  return [join(directory, 'CommandMap', 'CommandMap.ts'), join(directory, 'parts', 'CommandMap', 'CommandMap.ts')]
}

// Returns the command map of the package that contains `filename`, or `undefined` when there is none or when
// its keys cannot be resolved statically.
export const getCommandMap = (filename: string): CommandMap | undefined => {
  if (!isAbsolute(filename)) {
    return undefined
  }
  let directory = dirname(filename)
  while (true) {
    for (const candidate of getCandidates(directory)) {
      const stats = getStats(candidate)
      if (stats?.isFile()) {
        return loadCommandMap(candidate, stats.mtimeMs, stats.size)
      }
    }
    const parent = dirname(directory)
    if (parent === directory || existsSync(join(directory, 'package.json'))) {
      return undefined
    }
    directory = parent
  }
}

const getEditDistance = (a: string, b: string): number => {
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index)
  for (let i = 1; i <= a.length; i++) {
    const current = [i]
    for (let j = 1; j <= b.length; j++) {
      const substitution = previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      current.push(Math.min(previous[j] + 1, current[j - 1] + 1, substitution))
    }
    previous = current
  }
  return previous[b.length]
}

// Returns the candidate that is most similar to `value`, when it is at most two edits away.
export const getClosestMatch = (value: string, candidates: Iterable<string>): string | undefined => {
  let closest: string | undefined
  let closestDistance = Math.min(maxSuggestionDistance, value.length - 1) + 1
  for (const candidate of candidates) {
    if (Math.abs(candidate.length - value.length) >= closestDistance) {
      continue
    }
    const distance = getEditDistance(value, candidate)
    if (distance >= closestDistance) {
      continue
    }
    closest = candidate
    closestDistance = distance
  }
  return closest
}
