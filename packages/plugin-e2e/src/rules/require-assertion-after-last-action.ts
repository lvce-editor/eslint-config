import type { Rule } from 'eslint'
import type * as ESTree from 'estree'
import type { FunctionNode } from './ast.ts'
import { getChildNodes, getStaticString, isFunctionNode, isNode } from './ast.ts'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Require an assertion after the last action of an E2E test',
  },
  messages: {
    actionAfterLastAssertion: '`{{name}}` runs after the last assertion, so its effect is never verified. Add an assertion after it.',
  },
  schema: [],
  type: 'problem',
}

// Same names as e2e/require-assertion: expect, should*, assert*, verify* and waitFor* calls assert.
const assertionNamePattern = /^(?:assert|expect|should|verify|waitFor)(?:$|[A-Z_])/

// Methods that only read state or build values have no effect that needs to be verified.
const readNamePattern = /^(?:create|get|has|is|read|resolve)(?:$|[A-Z_])/

// Cleanup that may run at the end of a test without being verified. Command ids are checked as well.
const cleanupCalls = new Set(['FileSystem.remove', 'Main.closeAllEditors', 'PointerCapture.unmock', 'Preferences.update', 'Settings.update'])

// Calls such as Command.execute('Editor.shouldHaveText', ...) are classified by their command id.
const commandMethods = new Set(['execute', 'executeExtensionCommand'])

const wrapperExpressionTypes = new Set(['ChainExpression', 'TSAsExpression', 'TSNonNullExpression', 'TSSatisfiesExpression'])

const unwrapExpression = (node: ESTree.Node | null | undefined): ESTree.Node | undefined => {
  let current: unknown = node
  while (isNode(current) && wrapperExpressionTypes.has(current.type)) {
    current = (current as unknown as { readonly expression: unknown }).expression
  }
  return isNode(current) ? current : undefined
}

const getTestFunction = (node: ESTree.ExportNamedDeclaration): FunctionNode | undefined => {
  const { declaration } = node
  if (declaration?.type === 'FunctionDeclaration') {
    // `export default function () {}` has no id, although the ESTree type says otherwise.
    const { id } = declaration as { readonly id: ESTree.Identifier | null }
    return id?.name === 'test' ? declaration : undefined
  }
  if (declaration?.type !== 'VariableDeclaration') {
    return undefined
  }
  for (const declarator of declaration.declarations) {
    if (declarator.id.type === 'Identifier' && declarator.id.name === 'test') {
      const init = unwrapExpression(declarator.init)
      return isFunctionNode(init) ? init : undefined
    }
  }
  return undefined
}

// Collects the test API namespaces destructured from the first parameter, such as Editor in ({ Editor, expect }).
const getNamespaces = (testFunction: FunctionNode): ReadonlySet<string> => {
  const namespaces = new Set<string>()
  let param = testFunction.params.at(0)
  if (param?.type === 'AssignmentPattern') {
    param = param.left
  }
  if (param?.type !== 'ObjectPattern') {
    return namespaces
  }
  for (const property of param.properties) {
    if (property.type !== 'Property') {
      continue
    }
    const value = property.value.type === 'AssignmentPattern' ? property.value.left : property.value
    if (value.type === 'Identifier' && /^[A-Z]/.test(value.name)) {
      namespaces.add(value.name)
    }
  }
  return namespaces
}

const getCalleeName = (callee: ESTree.Node): string | undefined => {
  const node = unwrapExpression(callee)
  if (node?.type === 'Identifier') {
    return node.name
  }
  if (node?.type === 'MemberExpression' && !node.computed && node.property.type === 'Identifier') {
    return node.property.name
  }
  return undefined
}

// True for expect(...).toX(...) and expect(...).not.toX(...).
const isExpectChain = (callee: ESTree.Node): boolean => {
  let current = unwrapExpression(callee)
  while (current?.type === 'MemberExpression' || current?.type === 'CallExpression') {
    current = unwrapExpression(current.type === 'MemberExpression' ? current.object : current.callee)
  }
  return current?.type === 'Identifier' && current.name === 'expect'
}

const getMethodName = (id: string): string => {
  return id.slice(id.lastIndexOf('.') + 1)
}

// Returns the command id of Command.execute('Editor.type', ...) style calls.
const getCommandId = (node: ESTree.CallExpression, namespaces: ReadonlySet<string>): string | undefined => {
  const callee = unwrapExpression(node.callee)
  if (callee?.type !== 'MemberExpression' || callee.computed || callee.property.type !== 'Identifier' || !commandMethods.has(callee.property.name)) {
    return undefined
  }
  const object = unwrapExpression(callee.object)
  if (object?.type !== 'Identifier' || object.name !== 'Command' || !namespaces.has(object.name)) {
    return undefined
  }
  return getStaticString(node.arguments.at(0))
}

const isAssertionCall = (node: ESTree.CallExpression, namespaces: ReadonlySet<string>, assertionHelpers: ReadonlySet<string>): boolean => {
  // A helper that receives expect, such as pressEscapeUntilHidden(KeyBoard, expect, dialog), asserts on the test's behalf.
  if (node.arguments.some((argument) => argument.type === 'Identifier' && argument.name === 'expect') || isExpectChain(node.callee)) {
    return true
  }
  const callee = unwrapExpression(node.callee)
  if (callee?.type === 'Identifier' && assertionHelpers.has(callee.name)) {
    return true
  }
  const commandId = getCommandId(node, namespaces)
  const name = commandId === undefined ? getCalleeName(node.callee) : getMethodName(commandId)
  return name !== undefined && assertionNamePattern.test(name)
}

const getActionName = (node: ESTree.CallExpression, namespaces: ReadonlySet<string>): string | undefined => {
  const callee = unwrapExpression(node.callee)
  if (callee?.type !== 'MemberExpression' || callee.computed || callee.property.type !== 'Identifier') {
    return undefined
  }
  const object = unwrapExpression(callee.object)
  if (object?.type !== 'Identifier' || !namespaces.has(object.name)) {
    return undefined
  }
  const method = callee.property.name
  const name = `${object.name}.${method}`
  if (readNamePattern.test(method) || cleanupCalls.has(name)) {
    return undefined
  }
  const commandId = getCommandId(node, namespaces)
  if (commandId === undefined) {
    return name
  }
  if (readNamePattern.test(getMethodName(commandId)) || cleanupCalls.has(commandId)) {
    return undefined
  }
  return `${name}('${commandId}')`
}

interface Action {
  readonly name: string
  readonly node: ESTree.Node
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const { visitorKeys } = context.sourceCode

  // Functions declared in the same file, such as const trace = async () => { ... throw ... }, keyed by name.
  const getLocalFunctions = (): ReadonlyMap<string, FunctionNode> => {
    const functions = new Map<string, FunctionNode>()
    const collect = (current: ESTree.Node): void => {
      if (current.type === 'FunctionDeclaration') {
        const { id } = current as { readonly id: ESTree.Identifier | null }
        if (id) {
          functions.set(id.name, current)
        }
      }
      if (current.type === 'VariableDeclarator' && current.id.type === 'Identifier') {
        const init = unwrapExpression(current.init)
        if (isFunctionNode(init)) {
          functions.set(current.id.name, init)
        }
      }
      for (const child of getChildNodes(current, visitorKeys)) {
        collect(child)
      }
    }
    collect(context.sourceCode.ast)
    return functions
  }

  // Names of local helpers that assert, directly or through other local helpers.
  const getAssertionHelpers = (namespaces: ReadonlySet<string>): ReadonlySet<string> => {
    const functions = getLocalFunctions()
    const helpers = new Set<string>()
    const containsAssertion = (current: ESTree.Node): boolean => {
      if (current.type === 'ThrowStatement' || (current.type === 'CallExpression' && isAssertionCall(current, namespaces, helpers))) {
        return true
      }
      return getChildNodes(current, visitorKeys).some(containsAssertion)
    }
    let changed = true
    while (changed) {
      changed = false
      for (const [name, fn] of functions) {
        if (name === 'test' || helpers.has(name) || !containsAssertion(fn.body)) {
          continue
        }
        helpers.add(name)
        changed = true
      }
    }
    return helpers
  }

  return {
    ExportNamedDeclaration(node: ESTree.ExportNamedDeclaration): void {
      const testFunction = getTestFunction(node)
      if (!testFunction) {
        return
      }
      const namespaces = getNamespaces(testFunction)
      const assertionHelpers = getAssertionHelpers(namespaces)
      // Steps of the test in source order: an action, or undefined for an assertion.
      const steps: (Action | undefined)[] = []

      // Visits nodes in evaluation order: arguments and callee before the call itself.
      const visit = (current: ESTree.Node): void => {
        if (isFunctionNode(current)) {
          return
        }
        if (current.type === 'TryStatement') {
          // Cleanup in finally runs after the test whether or not it passed.
          visit(current.block)
          if (current.handler) {
            visit(current.handler)
          }
          return
        }
        for (const child of getChildNodes(current, visitorKeys)) {
          visit(child)
        }
        if (current.type === 'ThrowStatement' || (current.type === 'CallExpression' && isAssertionCall(current, namespaces, assertionHelpers))) {
          steps.push(undefined)
          return
        }
        if (current.type === 'CallExpression') {
          const name = getActionName(current, namespaces)
          if (name !== undefined) {
            steps.push({ name, node: current })
          }
        }
      }

      visit(testFunction.body)
      const lastAssertionIndex = steps.lastIndexOf(undefined)
      // Without any assertion there is nothing to compare against; e2e/require-assertion reports that case.
      if (lastAssertionIndex === -1) {
        return
      }
      const actionsAfterLastAssertion = steps.slice(lastAssertionIndex + 1)
      for (const action of actionsAfterLastAssertion) {
        if (action) {
          context.report({
            data: { name: action.name },
            messageId: 'actionAfterLastAssertion',
            node: action.node,
          })
        }
      }
    },
  }
}
