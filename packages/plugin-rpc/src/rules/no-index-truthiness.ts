import type { Rule } from 'eslint'
import type * as ESTree from 'estree'
import ts from 'typescript'

interface TypeServices {
  readonly esTreeNodeToTSNodeMap?: { readonly get: (node: ESTree.Node) => ts.Node | undefined }
  readonly program?: ts.Program
}

// What makes an expression an index, apart from its type.
interface IndexSource {
  // The search function that the index is the result of, for example `indexOf`.
  readonly method?: string
  // The name of the variable or property.
  readonly name: string
}

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow testing an index for truthiness, because 0 is a valid index',
  },
  messages: {
    indexTruthiness:
      '`{{name}}` is an index, and 0 is a valid index: this check treats index 0 like a missing index. Compare explicitly instead, for example `{{name}} === -1`, `{{name}} >= 0` or `{{name}} > 0`.',
    optionalIndexTruthiness:
      '`{{name}}` is an optional index, and 0 is a valid index: this check treats index 0 like a missing index. Compare explicitly instead, for example `{{name}} === {{missing}}`, or use `??` for a default value.',
    searchResultTruthiness:
      '`{{method}}()` returns -1 when nothing is found, and 0 is a valid index: the result is truthy for "not found" and falsy for index 0. Compare it with -1 instead, for example `!== -1` or `=== -1`.',
  },
  schema: [],
  type: 'problem',
}

// These return -1 when nothing is found, so the truthiness of the result is wrong for "not found" and for index 0.
const searchFunctions = new Set(['findIndex', 'findLastIndex', 'indexOf', 'lastIndexOf'])

// `search` only returns an index when it is `String.prototype.search`.
const stringSearchMethod = 'search'

const maxDisplayLength = 60

const simpleExpressionRegex = /^[\w$#.?!]+$/

const namePrefixRegex = /^[#$_]+/

// `index`, `focusedIndex`, `this.#index`, `this._index`
const isIndexName = (name: string): boolean => {
  const bareName = name.replace(namePrefixRegex, '')
  return bareName === 'index' || bareName.endsWith('Index')
}

const getDisplayName = (text: string, name: string): string => {
  return text.length <= maxDisplayLength && simpleExpressionRegex.test(text) ? text : name
}

const unwrap = (node: ESTree.Node): ESTree.Node => {
  const type = node.type as string
  if (type === 'ChainExpression' || type === 'TSNonNullExpression') {
    return unwrap((node as unknown as { readonly expression: ESTree.Node }).expression)
  }
  return node
}

const skipOuterExpressions = (node: ts.Expression): ts.Expression => {
  if (ts.isParenthesizedExpression(node) || ts.isNonNullExpression(node)) {
    return skipOuterExpressions(node.expression)
  }
  return node
}

const isZero = (node: ESTree.Node): boolean => {
  return node.type === 'Literal' && node.value === 0
}

const comparisonOperators = new Set(['!=', '!==', '<', '<=', '==', '===', '>', '>='])

const getNumber = (node: ESTree.Node): number | undefined => {
  if (node.type === 'Literal' && typeof node.value === 'number') {
    return node.value
  }
  if (node.type === 'UnaryExpression' && node.operator === '-' && node.argument.type === 'Literal' && typeof node.argument.value === 'number') {
    return -node.argument.value
  }
  return undefined
}

const compare = (left: number, operator: string, right: number): boolean => {
  switch (operator) {
    case '!=':
    case '!==':
      return left !== right
    case '<':
      return left < right
    case '<=':
      return left <= right
    case '==':
    case '===':
      return left === right
    case '>':
      return left > right
    default:
      return left >= right
  }
}

const getOperands = (node: ESTree.Node, operator: string): readonly ESTree.Node[] => {
  if (node.type === 'LogicalExpression' && node.operator === operator) {
    return [...getOperands(node.left, operator), ...getOperands(node.right, operator)]
  }
  return [node]
}

// `state?.index` and `state.index`, or `index!` and `index`, are the same index.
const normalize = (text: string): string => {
  return text.replaceAll('?.', '.').replaceAll('!', '')
}

const isConstDeclaration = (declaration: ts.VariableDeclaration): boolean => {
  return ts.isVariableDeclarationList(declaration.parent) && (declaration.parent.flags & ts.NodeFlags.Const) !== 0
}

const getCallOfCallback = (callback: ts.Node): ts.CallExpression | undefined => {
  let argument = callback
  while (ts.isParenthesizedExpression(argument.parent)) {
    argument = argument.parent
  }
  const call = argument.parent
  return ts.isCallExpression(call) && call.arguments.some((candidate) => candidate === argument) ? call : undefined
}

// `for (const index of items.keys())` and `for (const [index, item] of items.entries())`
const isLoopVariableOf = (declaration: ts.VariableDeclaration, method: string): boolean => {
  const list = declaration.parent
  if (!ts.isVariableDeclarationList(list) || !ts.isForOfStatement(list.parent)) {
    return false
  }
  const iterable = skipOuterExpressions(list.parent.expression)
  return ts.isCallExpression(iterable) && ts.isPropertyAccessExpression(iterable.expression) && iterable.expression.name.text === method
}

// `items.map((item, index) => ...)`, and `items.reduce((result, item, index) => ...)`
const isCallbackIndex = (declaration: ts.ParameterDeclaration): boolean => {
  const callback = declaration.parent
  if (!ts.isArrowFunction(callback) && !ts.isFunctionExpression(callback)) {
    return false
  }
  const call = getCallOfCallback(callback)
  if (!call) {
    return false
  }
  const callee = call.expression
  const isReduce = ts.isPropertyAccessExpression(callee) && (callee.name.text === 'reduce' || callee.name.text === 'reduceRight')
  return callback.parameters.indexOf(declaration) === (isReduce ? 2 : 1)
}

// The index of an iteration is never missing: the index parameter of a callback, the counter of a `for` loop and the keys of
// `entries()` and `keys()`. A truthiness check of such an index can only mean "not the first item".
const isIterationIndex = (declaration: ts.Declaration): boolean => {
  if (ts.isParameter(declaration)) {
    return isCallbackIndex(declaration)
  }
  if (ts.isVariableDeclaration(declaration)) {
    return (ts.isVariableDeclarationList(declaration.parent) && ts.isForStatement(declaration.parent.parent)) || isLoopVariableOf(declaration, 'keys')
  }
  if (ts.isBindingElement(declaration)) {
    const pattern = declaration.parent
    return (
      ts.isArrayBindingPattern(pattern) &&
      pattern.elements[0] === declaration &&
      ts.isVariableDeclaration(pattern.parent) &&
      isLoopVariableOf(pattern.parent, 'entries')
    )
  }
  return false
}

const hasFlag = (type: ts.Type, flag: ts.TypeFlags): boolean => {
  return (type.flags & flag) !== 0
}

// `number`, or `number` together with `undefined` or `null`. Returns the value that stands for a missing index (an empty
// string when the type has none), or `undefined` for every other type. Number literal types (`0 | 1`) and enums are flags,
// not indexes.
const getMissingValue = (type: ts.Type): string | undefined => {
  if (hasFlag(type, ts.TypeFlags.Number)) {
    return ''
  }
  if (!type.isUnion()) {
    return undefined
  }
  let hasNumber = false
  let missing = ''
  for (const part of type.types) {
    if (hasFlag(part, ts.TypeFlags.Number)) {
      hasNumber = true
    } else if (hasFlag(part, ts.TypeFlags.Undefined)) {
      missing = 'undefined'
    } else if (hasFlag(part, ts.TypeFlags.Null)) {
      missing ||= 'null'
    } else {
      return undefined
    }
  }
  return hasNumber ? missing : undefined
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const services: TypeServices | undefined = context.sourceCode.parserServices
  const program = services?.program
  const nodeMap = services?.esTreeNodeToTSNodeMap
  if (!program || !nodeMap) {
    // Plain JavaScript files are linted without type information.
    return {}
  }
  const checker = program.getTypeChecker()
  const { sourceCode } = context

  const isDefaultLibraryCall = (call: ts.CallExpression): boolean => {
    const declaration = checker.getResolvedSignature(call)?.declaration
    return declaration !== undefined && program.isSourceFileDefaultLibrary(declaration.getSourceFile())
  }

  const getSearchFunction = (expression: ts.Expression): string | undefined => {
    const call = skipOuterExpressions(expression)
    if (!ts.isCallExpression(call)) {
      return undefined
    }
    const callee = skipOuterExpressions(call.expression)
    if (ts.isIdentifier(callee)) {
      return searchFunctions.has(callee.text) ? callee.text : undefined
    }
    if (!ts.isPropertyAccessExpression(callee)) {
      return undefined
    }
    const name = callee.name.text
    if (searchFunctions.has(name)) {
      return name
    }
    return name === stringSearchMethod && isDefaultLibraryCall(call) ? name : undefined
  }

  // The search function whose result `identifier` holds: `const position = text.indexOf(':')`.
  const getSearchFunctionOfVariable = (declaration: ts.Declaration | undefined): string | undefined => {
    if (!declaration || !ts.isVariableDeclaration(declaration) || !isConstDeclaration(declaration) || !declaration.initializer) {
      return undefined
    }
    return getSearchFunction(declaration.initializer)
  }

  // The result of `node` for index 0, when it compares the index with a number: `index > 0` is false, `index === 0` is true.
  const getResultForZero = (node: ESTree.Node, text: string): boolean | undefined => {
    if (node.type !== 'BinaryExpression' || !comparisonOperators.has(node.operator)) {
      return undefined
    }
    const right = getNumber(node.right)
    if (right !== undefined && normalize(sourceCode.getText(node.left)) === text) {
      return compare(0, node.operator, right)
    }
    const left = getNumber(node.left)
    if (left !== undefined && normalize(sourceCode.getText(node.right)) === text) {
      return compare(left, node.operator, 0)
    }
    return undefined
  }

  // `index && index > 0` and `index || index === 0` say what happens for index 0: another operand of the same `&&` or `||`
  // decides the result for 0, whatever the truthiness check says.
  const isZeroDecidedByOtherOperand = (operand: ESTree.Node): boolean => {
    let condition = operand as Rule.Node
    while (condition.parent?.type === 'UnaryExpression' && condition.parent.operator === '!') {
      condition = condition.parent
    }
    const { parent } = condition
    if (parent?.type !== 'LogicalExpression' || parent.operator === '??') {
      return false
    }
    const { operator } = parent
    let chain: Rule.Node = parent
    while (chain.parent.type === 'LogicalExpression' && chain.parent.operator === operator) {
      chain = chain.parent
    }
    const text = normalize(sourceCode.getText(operand))
    // `||` is decided by an operand that is true, `&&` by an operand that is false.
    const deciding = operator === '||'
    return getOperands(chain, operator).some((candidate) => getResultForZero(candidate, text) === deciding)
  }

  const getIndexSource = (tsNode: ts.Node): IndexSource | undefined => {
    if (ts.isCallExpression(tsNode)) {
      const method = getSearchFunction(tsNode)
      return method ? { method, name: method } : undefined
    }
    if (ts.isIdentifier(tsNode)) {
      const declaration = checker.getSymbolAtLocation(tsNode)?.valueDeclaration
      const method = getSearchFunctionOfVariable(declaration)
      if (method) {
        return { method, name: tsNode.text }
      }
      return isIndexName(tsNode.text) && !(declaration && isIterationIndex(declaration)) ? { name: tsNode.text } : undefined
    }
    if (ts.isPropertyAccessExpression(tsNode)) {
      return isIndexName(tsNode.name.text) ? { name: tsNode.name.text } : undefined
    }
    if (ts.isElementAccessExpression(tsNode) && ts.isStringLiteralLike(tsNode.argumentExpression)) {
      return isIndexName(tsNode.argumentExpression.text) ? { name: tsNode.argumentExpression.text } : undefined
    }
    return undefined
  }

  const checkOperand = (operand: ESTree.Node): void => {
    // `state?.index` and `index!` are still that index.
    const node = unwrap(operand)
    const tsOperand = nodeMap.get(operand)
    const tsNode = nodeMap.get(node)
    if (!tsOperand || !tsNode) {
      return
    }
    const source = getIndexSource(tsNode)
    if (!source) {
      return
    }
    const missing = getMissingValue(checker.getTypeAtLocation(tsOperand))
    if (missing === undefined || isZeroDecidedByOtherOperand(operand)) {
      return
    }
    if (source.method) {
      context.report({ data: { method: source.method }, messageId: 'searchResultTruthiness', node })
      return
    }
    const name = getDisplayName(sourceCode.getText(node), source.name)
    if (missing) {
      context.report({ data: { missing, name }, messageId: 'optionalIndexTruthiness', node })
      return
    }
    context.report({ data: { name }, messageId: 'indexTruthiness', node })
  }

  // `condition` is only used for whether it is truthy.
  const checkCondition = (node: ESTree.Node): void => {
    if (node.type === 'LogicalExpression') {
      // The left operand of `&&` and `||` is always a condition, see `LogicalExpression` below.
      if (node.operator !== '??') {
        checkCondition(node.right)
      }
      return
    }
    checkOperand(node)
  }

  // `Boolean(index)` is the same check as `!!index`, unless `Boolean` is a local function.
  const isGlobalBooleanCall = (node: ESTree.CallExpression): boolean => {
    if (node.callee.type !== 'Identifier' || node.callee.name !== 'Boolean' || node.arguments.length !== 1) {
      return false
    }
    const tsCallee = nodeMap.get(node.callee)
    const declarations = tsCallee && checker.getSymbolAtLocation(tsCallee)?.declarations
    return Boolean(declarations?.every((declaration) => program.isSourceFileDefaultLibrary(declaration.getSourceFile())))
  }

  return {
    CallExpression(node: ESTree.CallExpression): void {
      if (isGlobalBooleanCall(node)) {
        checkCondition(node.arguments[0])
      }
    },
    ConditionalExpression(node: ESTree.ConditionalExpression): void {
      checkCondition(node.test)
    },
    DoWhileStatement(node: ESTree.DoWhileStatement): void {
      checkCondition(node.test)
    },
    ForStatement(node: ESTree.ForStatement): void {
      if (node.test) {
        checkCondition(node.test)
      }
    },
    IfStatement(node: ESTree.IfStatement): void {
      checkCondition(node.test)
    },
    LogicalExpression(node: ESTree.LogicalExpression): void {
      if (node.operator === '??') {
        return
      }
      // `index || 0` keeps 0 as 0.
      if (node.operator === '||' && isZero(node.right)) {
        return
      }
      checkCondition(node.left)
    },
    UnaryExpression(node: ESTree.UnaryExpression): void {
      if (node.operator === '!') {
        checkCondition(node.argument)
      }
    },
    WhileStatement(node: ESTree.WhileStatement): void {
      checkCondition(node.test)
    },
  }
}
