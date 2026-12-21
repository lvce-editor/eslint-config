import { type Dirent, readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, dirname, extname, isAbsolute, join, relative, resolve } from 'node:path'
import {
  getProperty,
  isArrayExpressionNode,
  isIdentifierNode,
  isLiteralNode,
  isMemberExpressionNode,
  isObjectExpressionNode,
  isTemplateLiteralNode,
  type ObjectExpressionNode,
} from './ast.ts'

export type ListenerId = number | string

export interface ListenerConstant {
  // The module that declares the constant.
  readonly path: string
  readonly value: ListenerId
}

export interface RegisteredListeners {
  // The modules that declare the constants used as registration names.
  readonly modules: ReadonlySet<string>
  // The value of every registration name in the package.
  readonly values: ReadonlySet<ListenerId>
}

export interface Resolver {
  // Resolves a constant that the linted file imports from a relative module.
  readonly getConstant: (source: string, imported: string) => ListenerConstant | undefined
  // Returns undefined when the registrations of the package cannot be resolved statically.
  readonly getRegisteredListeners: () => RegisteredListeners | undefined
}

interface ImportBinding {
  // undefined for a namespace import
  readonly imported: string | undefined
  readonly source: string
}

type NameReference =
  | { readonly imported: string; readonly kind: 'import'; readonly source: string }
  | { readonly kind: 'unknown' }
  | { readonly kind: 'value'; readonly value: ListenerId }

interface ModuleFacts {
  // Exported top-level constants with a number or string literal value.
  readonly constants: ReadonlyMap<string, ListenerId>
  // The `name` of every `{ name, params }` object in the module.
  readonly registrations: readonly NameReference[]
}

interface FileEntry {
  // undefined until the module is parsed, which only happens when its text can contain registrations or its constants are needed.
  facts: ModuleFacts | undefined
  readonly mayRegister: boolean
  readonly mtimeMs: number
  readonly size: number
}

interface PackageEntry {
  readonly candidates: readonly string[]
  readonly scannedAt: number
}

interface Cache {
  readonly files: Map<string, FileEntry>
  readonly packages: Map<string, PackageEntry>
}

interface AstNode {
  readonly type: string
}

interface ParseResult {
  readonly ast?: unknown
}

type Parse = (text: string, options: Readonly<Record<string, unknown>>) => unknown

// Edits to known files are detected through their modification time on every lookup. Only the discovery of new files waits for this interval.
const scanInterval = 10_000

// Larger modules are bundles or generated code. They are treated like modules that cannot be resolved statically instead of being parsed.
const maxParsedLength = 1_000_000

// The options that ESLint itself passes to a parser, without the project options that would make the parser create a type-checked program.
const parserOptions = {
  comment: true,
  ecmaVersion: 'latest',
  loc: true,
  range: true,
  sourceType: 'module',
  tokens: true,
}

const sourceExtensions = new Set(['.cjs', '.cts', '.js', '.mjs', '.mts', '.ts'])

const ignoredDirectories = new Set(['dist', 'node_modules'])

const ignoredKeys = new Set(['comments', 'loc', 'parent', 'range', 'tokens'])

const transparentTypes = new Set(['TSAsExpression', 'TSNonNullExpression', 'TSSatisfiesExpression', 'TSTypeAssertion'])

const resolvedExtensions: Readonly<Record<string, readonly string[]>> = {
  '.cjs': ['.cjs', '.cts'],
  '.cts': ['.cts'],
  '.js': ['.js', '.ts'],
  '.mjs': ['.mjs', '.mts'],
  '.mts': ['.mts'],
  '.ts': ['.ts'],
}

const implicitSuffixes: readonly string[] = ['.ts', '.js', '/index.ts', '/index.js']

const unknownReference: NameReference = { kind: 'unknown' }

const unknownFacts: ModuleFacts = {
  constants: new Map(),
  registrations: [unknownReference],
}

const caches = new WeakMap<object, Cache>()

const sourceRoots = new Map<string, string | undefined>()

const isAstNode = (value: unknown): value is AstNode => {
  return typeof value === 'object' && value !== null && 'type' in value && typeof value.type === 'string'
}

const isListenerId = (value: unknown): value is ListenerId => {
  return typeof value === 'number' || typeof value === 'string'
}

const isRelative = (source: string): boolean => {
  return source.startsWith('./') || source.startsWith('../')
}

const getChildren = (node: AstNode): readonly AstNode[] => {
  const children: AstNode[] = []
  for (const [key, value] of Object.entries(node)) {
    if (ignoredKeys.has(key)) {
      continue
    }
    if (Array.isArray(value)) {
      children.push(...value.filter(isAstNode))
    } else if (isAstNode(value)) {
      children.push(value)
    }
  }
  return children
}

const forEachNode = (root: unknown, visit: (node: AstNode) => void): void => {
  const pending = isAstNode(root) ? [root] : []
  for (let node = pending.pop(); node; node = pending.pop()) {
    visit(node)
    pending.push(...getChildren(node))
  }
}

const unwrap = (node: unknown): unknown => {
  let current = node
  while (isAstNode(current) && transparentTypes.has(current.type) && 'expression' in current) {
    current = current.expression
  }
  return current
}

const getLiteralValue = (node: unknown): ListenerId | undefined => {
  return isLiteralNode(node) && isListenerId(node.value) ? node.value : undefined
}

const getTemplateValue = (node: unknown): string | undefined => {
  if (!isTemplateLiteralNode(node) || node.expressions.length > 0 || node.quasis.length !== 1) {
    return undefined
  }
  return node.quasis[0].value.cooked ?? undefined
}

const getStaticValue = (node: unknown): ListenerId | undefined => {
  const expression = unwrap(node)
  return getLiteralValue(expression) ?? getTemplateValue(expression)
}

const getName = (node: unknown): string | undefined => {
  if (isIdentifierNode(node)) {
    return node.name
  }
  if (isLiteralNode(node) && typeof node.value === 'string') {
    return node.value
  }
  return undefined
}

const getArray = (node: AstNode, key: string): readonly unknown[] => {
  const value: unknown = (node as unknown as Readonly<Record<string, unknown>>)[key]
  return Array.isArray(value) ? value : []
}

const getField = (node: AstNode, key: string): unknown => {
  return (node as unknown as Readonly<Record<string, unknown>>)[key]
}

const collectImports = (statement: AstNode, imports: Map<string, ImportBinding>): void => {
  const source = getStaticValue(getField(statement, 'source'))
  if (typeof source !== 'string') {
    return
  }
  for (const specifier of getArray(statement, 'specifiers')) {
    if (!isAstNode(specifier)) {
      continue
    }
    const local = getName(getField(specifier, 'local'))
    if (local === undefined) {
      continue
    }
    if (specifier.type === 'ImportNamespaceSpecifier') {
      imports.set(local, { imported: undefined, source })
    } else if (specifier.type === 'ImportSpecifier') {
      imports.set(local, { imported: getName(getField(specifier, 'imported')) ?? local, source })
    } else {
      imports.set(local, { imported: 'default', source })
    }
  }
}

const collectConstants = (declaration: unknown, constants: Map<string, ListenerId>): void => {
  if (!isAstNode(declaration) || declaration.type !== 'VariableDeclaration' || getField(declaration, 'kind') !== 'const') {
    return
  }
  for (const declarator of getArray(declaration, 'declarations')) {
    if (!isAstNode(declarator)) {
      continue
    }
    const name = getName(getField(declarator, 'id'))
    const value = getStaticValue(getField(declarator, 'init'))
    if (name !== undefined && value !== undefined) {
      constants.set(name, value)
    }
  }
}

const collectExportSpecifiers = (statement: AstNode, locals: ReadonlyMap<string, ListenerId>, constants: Map<string, ListenerId>): void => {
  if (getField(statement, 'source')) {
    return
  }
  for (const specifier of getArray(statement, 'specifiers')) {
    if (!isAstNode(specifier)) {
      continue
    }
    const local = getName(getField(specifier, 'local'))
    const exported = getName(getField(specifier, 'exported'))
    const value = local === undefined ? undefined : locals.get(local)
    if (exported !== undefined && value !== undefined) {
      constants.set(exported, value)
    }
  }
}

const getNameReference = (node: unknown, imports: ReadonlyMap<string, ImportBinding>, locals: ReadonlyMap<string, ListenerId>): NameReference => {
  const expression = unwrap(node)
  const value = getStaticValue(expression)
  if (value !== undefined) {
    return { kind: 'value', value }
  }
  if (isIdentifierNode(expression)) {
    const binding = imports.get(expression.name)
    if (binding) {
      return binding.imported === undefined ? unknownReference : { imported: binding.imported, kind: 'import', source: binding.source }
    }
    const local = locals.get(expression.name)
    return local === undefined ? unknownReference : { kind: 'value', value: local }
  }
  if (isMemberExpressionNode(expression) && !expression.computed && isIdentifierNode(expression.object) && isIdentifierNode(expression.property)) {
    const binding = imports.get(expression.object.name)
    if (binding && binding.imported === undefined) {
      return { imported: expression.property.name, kind: 'import', source: binding.source }
    }
  }
  return unknownReference
}

const isRegistration = (node: unknown): node is ObjectExpressionNode => {
  return isObjectExpressionNode(node) && Boolean(getProperty(node, 'name')) && Boolean(getProperty(node, 'params'))
}

// A registration list that spreads listeners of another package cannot be resolved from this package alone.
const spreadsForeignListeners = (elements: readonly unknown[], imports: ReadonlyMap<string, ImportBinding>): boolean => {
  if (!elements.some(isRegistration)) {
    return false
  }
  let foreign = false
  for (const element of elements) {
    if (!isAstNode(element) || element.type !== 'SpreadElement') {
      continue
    }
    forEachNode(element, (node) => {
      if (!isIdentifierNode(node)) {
        return
      }
      const binding = imports.get(node.name)
      if (binding && !isRelative(binding.source)) {
        foreign = true
      }
    })
  }
  return foreign
}

const collectDeclarations = (
  statement: AstNode,
  imports: Map<string, ImportBinding>,
  locals: Map<string, ListenerId>,
  constants: Map<string, ListenerId>,
): void => {
  switch (statement.type) {
    case 'ExportNamedDeclaration':
      collectConstants(getField(statement, 'declaration'), locals)
      collectConstants(getField(statement, 'declaration'), constants)
      break
    case 'ImportDeclaration':
      collectImports(statement, imports)
      break
    case 'VariableDeclaration':
      collectConstants(statement, locals)
      break
    default:
      break
  }
}

export const getModuleFacts = (program: unknown): ModuleFacts => {
  if (!isAstNode(program)) {
    return unknownFacts
  }
  const imports = new Map<string, ImportBinding>()
  const locals = new Map<string, ListenerId>()
  const constants = new Map<string, ListenerId>()
  const statements = getArray(program, 'body').filter(isAstNode)
  for (const statement of statements) {
    collectDeclarations(statement, imports, locals, constants)
  }
  for (const statement of statements) {
    if (statement.type === 'ExportNamedDeclaration') {
      collectExportSpecifiers(statement, locals, constants)
    }
  }
  const registrations: NameReference[] = []
  forEachNode(program, (node) => {
    if (isRegistration(node)) {
      registrations.push(getNameReference(getProperty(node, 'name')?.value, imports, locals))
    } else if (isArrayExpressionNode(node) && spreadsForeignListeners(node.elements, imports)) {
      registrations.push(unknownReference)
    }
  })
  return { constants, registrations }
}

const getParse = (parser: unknown): Parse | undefined => {
  if (typeof parser !== 'object' || parser === null) {
    return undefined
  }
  if ('parseForESLint' in parser && typeof parser.parseForESLint === 'function') {
    const parseForESLint = parser.parseForESLint as (text: string, options: Readonly<Record<string, unknown>>) => ParseResult
    return (text, options) => parseForESLint(text, options).ast
  }
  if ('parse' in parser && typeof parser.parse === 'function') {
    return parser.parse as Parse
  }
  return undefined
}

const parseModule = (parser: unknown, text: string, filePath: string): ModuleFacts => {
  try {
    const parse = getParse(parser)
    if (!parse || text.length > maxParsedLength) {
      return unknownFacts
    }
    return getModuleFacts(parse(text, { ...parserOptions, filePath }))
  } catch {
    return unknownFacts
  }
}

const mayContainRegistrations = (text: string): boolean => {
  return text.includes('params') && text.includes('name')
}

const getCache = (parser: object): Cache => {
  const existing = caches.get(parser)
  if (existing) {
    return existing
  }
  const cache: Cache = { files: new Map(), packages: new Map() }
  caches.set(parser, cache)
  return cache
}

const loadFile = (cache: Cache, parser: unknown, path: string, needsFacts: boolean): FileEntry | undefined => {
  try {
    const stats = statSync(path)
    if (!stats.isFile()) {
      return undefined
    }
    let entry = cache.files.get(path)
    if (entry?.mtimeMs !== stats.mtimeMs || entry.size !== stats.size) {
      const text = readFileSync(path, 'utf8')
      const mayRegister = mayContainRegistrations(text)
      entry = {
        facts: mayRegister || needsFacts ? parseModule(parser, text, path) : undefined,
        mayRegister,
        mtimeMs: stats.mtimeMs,
        size: stats.size,
      }
      cache.files.set(path, entry)
    } else if (needsFacts && !entry.facts) {
      entry.facts = parseModule(parser, readFileSync(path, 'utf8'), path)
    }
    return entry
  } catch {
    return undefined
  }
}

const getImportCandidates = (fromFile: string, source: string): readonly string[] => {
  const base = resolve(dirname(fromFile), source)
  const extension = extname(base)
  if (extension in resolvedExtensions) {
    const stem = base.slice(0, -extension.length)
    return resolvedExtensions[extension].map((resolvedExtension) => stem + resolvedExtension)
  }
  return implicitSuffixes.map((suffix) => resolve(base + suffix))
}

const resolveImportedConstant = (cache: Cache, parser: unknown, fromFile: string, source: string, imported: string): ListenerConstant | undefined => {
  if (!isRelative(source)) {
    return undefined
  }
  for (const path of getImportCandidates(fromFile, source)) {
    const entry = loadFile(cache, parser, path, true)
    if (entry?.facts) {
      const value = entry.facts.constants.get(imported)
      return value === undefined ? undefined : { path, value }
    }
  }
  return undefined
}

const isDirectory = (path: string): boolean => {
  try {
    return statSync(path).isDirectory()
  } catch {
    return false
  }
}

const isFile = (path: string): boolean => {
  try {
    return statSync(path).isFile()
  } catch {
    return false
  }
}

// Registrations are looked up in the `src` directory of the package: the nearest `src` ancestor, or else the `src` directory next to the nearest package.json.
const findSourceRoot = (filename: string): string | undefined => {
  const start = dirname(filename)
  if (sourceRoots.has(start)) {
    return sourceRoots.get(start)
  }
  let root: string | undefined
  let directory = start
  for (;;) {
    if (basename(directory) === 'src') {
      root = directory
      break
    }
    if (isFile(join(directory, 'package.json'))) {
      const source = join(directory, 'src')
      root = isDirectory(source) ? source : undefined
      break
    }
    const parent = dirname(directory)
    if (parent === directory) {
      break
    }
    directory = parent
  }
  sourceRoots.set(start, root)
  return root
}

const readDirectory = (directory: string): readonly Dirent[] => {
  try {
    return readdirSync(directory, { withFileTypes: true })
  } catch {
    return []
  }
}

const listSourceFiles = (root: string): readonly string[] => {
  const files: string[] = []
  const pending = [root]
  for (let directory = pending.pop(); directory !== undefined; directory = pending.pop()) {
    for (const entry of readDirectory(directory)) {
      const path = join(directory, entry.name)
      if (entry.isDirectory()) {
        if (!entry.name.startsWith('.') && !ignoredDirectories.has(entry.name)) {
          pending.push(path)
        }
      } else if (entry.isFile() && sourceExtensions.has(extname(entry.name)) && !entry.name.endsWith('.d.ts')) {
        files.push(path)
      }
    }
  }
  return files
}

const getCandidates = (cache: Cache, parser: unknown, root: string): readonly string[] => {
  const now = Date.now()
  const existing = cache.packages.get(root)
  if (existing && now - existing.scannedAt < scanInterval) {
    return existing.candidates
  }
  const candidates = listSourceFiles(root).filter((path) => loadFile(cache, parser, path, false)?.mayRegister)
  cache.packages.set(root, { candidates, scannedAt: now })
  return candidates
}

const isInside = (root: string, filename: string): boolean => {
  const path = relative(root, filename)
  return path !== '' && !path.startsWith('..') && !isAbsolute(path)
}

export const createResolver = (parser: unknown, filename: string, program: unknown): Resolver => {
  const cache = getCache(typeof parser === 'object' && parser !== null ? parser : caches)

  const getRegisteredListeners = (): RegisteredListeners | undefined => {
    const root = findSourceRoot(filename)
    if (root === undefined) {
      return undefined
    }
    const facts = new Map<string, ModuleFacts>()
    for (const path of getCandidates(cache, parser, root)) {
      const entry = loadFile(cache, parser, path, false)
      if (entry?.facts) {
        facts.set(path, entry.facts)
      }
    }
    if (isInside(root, filename)) {
      // The linted file can have unsaved changes, so its registrations are read from the given program instead of from disk.
      facts.set(filename, getModuleFacts(program))
    }
    const modules = new Set<string>()
    const values = new Set<ListenerId>()
    for (const [path, { registrations }] of facts) {
      for (const reference of registrations) {
        if (reference.kind === 'value') {
          values.add(reference.value)
          continue
        }
        const constant = reference.kind === 'import' ? resolveImportedConstant(cache, parser, path, reference.source, reference.imported) : undefined
        if (!constant) {
          return undefined
        }
        modules.add(constant.path)
        values.add(constant.value)
      }
    }
    return { modules, values }
  }

  return {
    getConstant: (source, imported) => resolveImportedConstant(cache, parser, filename, source, imported),
    getRegisteredListeners,
  }
}
