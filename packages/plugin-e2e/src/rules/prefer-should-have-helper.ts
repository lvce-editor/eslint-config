import type { Rule, Scope, SourceCode } from 'eslint'
import type * as ESTree from 'estree'
import { getChildNodes } from './ast.ts'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Prefer retrying `shouldHave*` test API helpers over reading a value once and throwing when it does not match',
  },
  fixable: 'code',
  messages: {
    preferShouldHaveHelper: 'Use `{{helper}}` instead of reading `{{getter}}` once and throwing: the helper retries until the value matches.',
  },
  type: 'suggestion',
}

interface HelperInfo {
  // Number of arguments the getter takes; the helper receives the same arguments followed by the expected value.
  readonly argumentCount: number
  readonly helper: string
}

// Getters of the test API (`@lvce-editor/test-worker`) that have a retrying `shouldHave*` counterpart
// which takes the same identifying arguments followed by the expected value.
const helpers: Readonly<Record<string, Readonly<Record<string, HelperInfo>>>> = {
  Editor: {
    getSelections: { argumentCount: 0, helper: 'shouldHaveSelections' },
    getText: { argumentCount: 0, helper: 'shouldHaveText' },
  },
  FileSystem: {
    readFile: { argumentCount: 1, helper: 'shouldHaveFile' },
  },
}

interface GetterCall {
  readonly call: ESTree.CallExpression
  readonly getter: string
  readonly info: HelperInfo
  readonly namespace: string
  readonly namespaceNode: ESTree.Expression
}

const getGetterCall = (node: ESTree.Node | null | undefined): GetterCall | undefined => {
  if (node?.type !== 'AwaitExpression' || node.argument.type !== 'CallExpression') {
    return undefined
  }
  const call = node.argument
  const { callee } = call
  if (callee.type !== 'MemberExpression' || callee.computed || callee.property.type !== 'Identifier' || callee.object.type === 'Super') {
    return undefined
  }
  const namespaceNode = callee.object
  let namespace: string
  if (namespaceNode.type === 'Identifier') {
    namespace = namespaceNode.name
  } else if (namespaceNode.type === 'MemberExpression' && !namespaceNode.computed && namespaceNode.property.type === 'Identifier') {
    namespace = namespaceNode.property.name
  } else {
    return undefined
  }
  if (!Object.hasOwn(helpers, namespace)) {
    return undefined
  }
  const namespaceHelpers = helpers[namespace]
  const getter = callee.property.name
  if (!Object.hasOwn(namespaceHelpers, getter)) {
    return undefined
  }
  return { call, getter, info: namespaceHelpers[getter], namespace, namespaceNode }
}

const getJsonStringifyArgument = (node: ESTree.Node): ESTree.Expression | undefined => {
  if (
    node.type !== 'CallExpression' ||
    node.arguments.length !== 1 ||
    node.callee.type !== 'MemberExpression' ||
    node.callee.computed ||
    node.callee.object.type !== 'Identifier' ||
    node.callee.object.name !== 'JSON' ||
    node.callee.property.type !== 'Identifier' ||
    node.callee.property.name !== 'stringify'
  ) {
    return undefined
  }
  const argument = node.arguments.at(0)
  return argument && argument.type !== 'SpreadElement' ? argument : undefined
}

interface Comparison {
  readonly expected: ESTree.Expression
}

// Matches `actual !== expected`, `actual != expected`, `!(actual === expected)` and the same forms with
// `JSON.stringify(...)` on both sides, where `isActual` identifies the actual value.
const getMismatchComparison = (test: ESTree.Expression, isActual: (node: ESTree.Node) => boolean): Comparison | undefined => {
  let binary: ESTree.BinaryExpression
  if (test.type === 'BinaryExpression' && (test.operator === '!==' || test.operator === '!=')) {
    binary = test
  } else if (
    test.type === 'UnaryExpression' &&
    test.operator === '!' &&
    test.argument.type === 'BinaryExpression' &&
    (test.argument.operator === '===' || test.argument.operator === '==')
  ) {
    binary = test.argument
  } else {
    return undefined
  }
  const { left, right } = binary
  if (left.type === 'PrivateIdentifier') {
    return undefined
  }
  const pairs: readonly (readonly [ESTree.Expression, ESTree.Expression])[] = [
    [left, right],
    [right, left],
  ]
  for (const [actual, expected] of pairs) {
    if (isActual(actual)) {
      return { expected }
    }
    const actualArgument = getJsonStringifyArgument(actual)
    const expectedArgument = getJsonStringifyArgument(expected)
    if (actualArgument && expectedArgument && isActual(actualArgument)) {
      return { expected: expectedArgument }
    }
  }
  return undefined
}

const isThrowOnly = (node: ESTree.Statement): boolean => {
  if (node.type === 'ThrowStatement') {
    return true
  }
  return node.type === 'BlockStatement' && node.body.length === 1 && node.body[0].type === 'ThrowStatement'
}

const throws = (node: ESTree.Statement): boolean => {
  if (node.type === 'ThrowStatement') {
    return true
  }
  return node.type === 'BlockStatement' && node.body.at(-1)?.type === 'ThrowStatement'
}

const isInside = (node: ESTree.Node, container: ESTree.Node): boolean => {
  const [start, end] = node.range ?? [0, 0]
  const [containerStart, containerEnd] = container.range ?? [0, 0]
  return start >= containerStart && end <= containerEnd
}

const unsafeExpectedTypes = new Set(['AssignmentExpression', 'AwaitExpression', 'UpdateExpression', 'YieldExpression'])

const hasSideEffectSyntax = (node: ESTree.Node, visitorKeys: SourceCode.VisitorKeys): boolean => {
  if (unsafeExpectedTypes.has(node.type)) {
    return true
  }
  return getChildNodes(node, visitorKeys).some((child) => hasSideEffectSyntax(child, visitorKeys))
}

const containsAwait = (node: ESTree.Node, visitorKeys: SourceCode.VisitorKeys): boolean => {
  if (node.type === 'AwaitExpression') {
    return true
  }
  return getChildNodes(node, visitorKeys).some((child) => containsAwait(child, visitorKeys))
}

// Returns the closest `if` statement whose test or consequent contains the node.
const getEnclosingIf = (node: Rule.Node): ESTree.IfStatement | undefined => {
  let current: Rule.Node = node
  while (current.parent) {
    const { parent } = current
    if (parent.type === 'IfStatement' && [parent.test, parent.consequent].includes(current as ESTree.Expression)) {
      return parent
    }
    current = parent
  }
  return undefined
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const { sourceCode } = context

  const canBuildHelperCall = (getterCall: GetterCall, expected: ESTree.Expression): boolean => {
    const { call, info } = getterCall
    if (call.arguments.length !== info.argumentCount || call.arguments.some((argument) => argument.type === 'SpreadElement')) {
      return false
    }
    if (
      getterCall.getter === 'getSelections' &&
      !(expected.type === 'NewExpression' && expected.callee.type === 'Identifier' && expected.callee.name === 'Uint32Array')
    ) {
      // `shouldHaveSelections` expects a `Uint32Array`, other expected values would compare differently.
      return false
    }
    return !hasSideEffectSyntax(expected, sourceCode.visitorKeys)
  }

  const buildHelperCall = (getterCall: GetterCall, expected: ESTree.Expression): string => {
    const args = [...getterCall.call.arguments, expected].map((argument) => sourceCode.getText(argument))
    return `await ${sourceCode.getText(getterCall.namespaceNode)}.${getterCall.info.helper}(${args.join(', ')})`
  }

  const report = (node: ESTree.Node, getterCall: GetterCall, fix: Rule.ReportFixer | null): void => {
    context.report({
      data: {
        getter: `${getterCall.namespace}.${getterCall.getter}`,
        helper: `${getterCall.namespace}.${getterCall.info.helper}`,
      },
      fix,
      messageId: 'preferShouldHaveHelper',
      node,
    })
  }

  // When the value is compared against something that is awaited later, such as
  // `if ((await Editor.getText()) !== originalText)`, the variable is the baseline, not the value under test.
  const isLaterRead = (expected: ESTree.Expression, declarator: ESTree.VariableDeclarator): boolean => {
    if (containsAwait(expected, sourceCode.visitorKeys)) {
      return true
    }
    if (expected.type !== 'Identifier') {
      return false
    }
    let scope: Scope.Scope | null = sourceCode.getScope(expected)
    while (scope) {
      const variable = scope.set.get(expected.name)
      if (variable) {
        const definition = variable.defs.at(0)
        return (
          definition?.node.type === 'VariableDeclarator' &&
          definition.node.init?.type === 'AwaitExpression' &&
          (definition.node.range?.[0] ?? 0) > (declarator.range?.[0] ?? 0)
        )
      }
      scope = scope.upper
    }
    return false
  }

  const hasCommentsInside = (node: ESTree.Node): boolean => {
    return sourceCode.getCommentsInside(node).length > 0
  }

  return {
    IfStatement(node: ESTree.IfStatement & Rule.NodeParentExtension): void {
      // Inline form: `if ((await FileSystem.readFile(uri)) !== expected) throw ...`
      if (!throws(node.consequent)) {
        return
      }
      let getterCall: GetterCall | undefined
      const comparison = getMismatchComparison(node.test, (candidate) => {
        const result = getGetterCall(candidate)
        if (result) {
          getterCall = result
          return true
        }
        return false
      })
      if (!comparison || !getterCall) {
        return
      }
      const inlineGetterCall = getterCall
      const canFix =
        !node.alternate &&
        isThrowOnly(node.consequent) &&
        !hasCommentsInside(node.test) &&
        canBuildHelperCall(inlineGetterCall, comparison.expected) &&
        node.parent.type !== 'IfStatement' &&
        node.parent.type !== 'LabeledStatement'
      report(
        inlineGetterCall.call,
        inlineGetterCall,
        canFix
          ? (fixer): Rule.Fix => {
              return fixer.replaceText(node, buildHelperCall(inlineGetterCall, comparison.expected))
            }
          : null,
      )
    },
    VariableDeclaration(node: ESTree.VariableDeclaration & Rule.NodeParentExtension): void {
      if (node.kind !== 'const' || node.declarations.length !== 1) {
        return
      }
      const declarator = node.declarations[0]
      if (declarator.id.type !== 'Identifier') {
        return
      }
      const getterCall = getGetterCall(declarator.init)
      if (!getterCall) {
        return
      }
      const variable: Scope.Variable | undefined = sourceCode.getDeclaredVariables(declarator).at(0)
      if (!variable) {
        return
      }
      const references = variable.references.filter((reference) => !reference.init)
      if (references.length === 0) {
        return
      }
      const ifStatements = new Set<ESTree.IfStatement>()
      const comparisons = new Map<ESTree.IfStatement, Comparison>()
      for (const reference of references) {
        const identifier = reference.identifier as ESTree.Identifier & Rule.NodeParentExtension
        const found = getEnclosingIf(identifier)
        if (!found || !throws(found.consequent)) {
          return
        }
        ifStatements.add(found)
        if (isInside(identifier, found.consequent)) {
          // Used in the error message of the throwing branch.
          continue
        }
        const comparison = getMismatchComparison(found.test, (candidate) => candidate === identifier)
        if (!comparison || isLaterRead(comparison.expected, declarator)) {
          return
        }
        comparisons.set(found, comparison)
      }
      for (const ifStatement of ifStatements) {
        if (!comparisons.has(ifStatement)) {
          return
        }
      }
      const comparisonEntries = [...comparisons]
      const onlyEntry = comparisonEntries.length === 1 ? comparisonEntries.at(0) : undefined
      let fix: Rule.ReportFixer | null = null
      if (onlyEntry) {
        const [ifStatement, comparison] = onlyEntry
        const { parent } = node
        const siblings = parent.type === 'BlockStatement' || parent.type === 'Program' ? parent.body : []
        const nextStatement = siblings.at(siblings.indexOf(node) + 1)
        const canFix =
          nextStatement === ifStatement &&
          !ifStatement.alternate &&
          isThrowOnly(ifStatement.consequent) &&
          !isInside(comparison.expected, declarator) &&
          !hasCommentsInside(node) &&
          !hasCommentsInside(ifStatement.test) &&
          sourceCode.getCommentsBefore(ifStatement).length === 0 &&
          canBuildHelperCall(getterCall, comparison.expected) &&
          references.every((reference) => !isInside(reference.identifier as ESTree.Identifier, comparison.expected))
        if (canFix) {
          fix = (fixer): Rule.Fix => {
            return fixer.replaceTextRange([node.range?.[0] ?? 0, ifStatement.range?.[1] ?? 0], buildHelperCall(getterCall, comparison.expected))
          }
        }
      }
      report(declarator, getterCall, fix)
    },
  }
}
