import type { Rule } from 'eslint'
import type * as ESTree from 'estree'
import { getChildNodes, getStaticString, isFunctionNode } from './ast.ts'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Prefer QuickPick.selectCurrentIndex() over pressing Enter after a quick pick action in E2E tests',
  },
  hasSuggestions: true,
  messages: {
    preferSelectCurrentIndex:
      'Use `QuickPick.selectCurrentIndex()` instead of pressing Enter after `{{action}}`. The key press only reaches the quick pick when its input is focused, and does not wait for the selection to finish.',
    useSelectCurrentIndex: 'Replace with `{{replacement}}`.',
  },
  type: 'problem',
}

type StatementKind = 'neutral' | 'other' | 'quickPick'

interface StatementInfo {
  readonly action?: string
  readonly kind: StatementKind
  // Source text of the QuickPick namespace expression, when it can be reused for the suggestion.
  readonly namespaceText?: string
}

// Quick pick calls that leave the quick pick open, waiting for a selection.
const quickPickInputMethods = new Set([
  'focusFirst',
  'focusIndex',
  'focusLast',
  'focusNext',
  'focusPrevious',
  'handleInput',
  'open',
  'setValue',
  'showRecent',
])

const assertionNamePattern = /^(?:assert|expect|should|verify|waitFor)(?:$|[A-Z_])/

// Calls that only read state or build locators; they neither change the app nor check it.
const neutralNamePattern = /^(?:get|read|exists|stat|is|has|nth|first|last|locator|Locator)(?:$|[A-Z_])/

const locatorActionNames = new Set(['click', 'dblclick', 'dispatchEvent', 'fill', 'focus', 'hover', 'press', 'type'])

const getPropertyName = (node: ESTree.MemberExpression): string | undefined => {
  if (!node.computed && node.property.type === 'Identifier') {
    return node.property.name
  }
  return undefined
}

// Returns the namespace name for `QuickPick` and for `api.QuickPick`.
const getNamespaceName = (node: ESTree.Node): string | undefined => {
  if (node.type === 'Identifier') {
    return node.name
  }
  if (node.type === 'MemberExpression' && node.object.type === 'Identifier') {
    return getPropertyName(node)
  }
  return undefined
}

const isEnterPress = (node: ESTree.CallExpression): boolean => {
  const { callee } = node
  return (
    callee.type === 'MemberExpression' &&
    getPropertyName(callee) === 'press' &&
    getNamespaceName(callee.object) === 'KeyBoard' &&
    node.arguments.length === 1 &&
    getStaticString(node.arguments[0]) === 'Enter'
  )
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const { sourceCode } = context
  const { visitorKeys } = sourceCode

  const classifyCall = (node: ESTree.CallExpression): StatementInfo => {
    const { callee } = node
    if (callee.type === 'Identifier') {
      // An unknown helper function can do anything, including closing the quick pick.
      const isKnown = assertionNamePattern.test(callee.name) || neutralNamePattern.test(callee.name)
      return { kind: isKnown ? 'neutral' : 'other' }
    }
    if (callee.type !== 'MemberExpression') {
      return { kind: 'other' }
    }
    const method = getPropertyName(callee)
    if (method === undefined) {
      return { kind: 'other' }
    }
    const namespace = getNamespaceName(callee.object)
    if (namespace === 'QuickPick' && quickPickInputMethods.has(method)) {
      return { action: `QuickPick.${method}`, kind: 'quickPick', namespaceText: sourceCode.getText(callee.object) }
    }
    if (namespace === 'Command' && method === 'execute') {
      const commandId = getStaticString(node.arguments[0])
      if (commandId?.startsWith('QuickPick.') && quickPickInputMethods.has(commandId.slice('QuickPick.'.length))) {
        return { action: `Command.execute('${commandId}')`, kind: 'quickPick' }
      }
      return { kind: 'other' }
    }
    if (assertionNamePattern.test(method) || neutralNamePattern.test(method)) {
      return { kind: 'neutral' }
    }
    if ((namespace !== undefined && /^[A-Z]/.test(namespace)) || locatorActionNames.has(method)) {
      return { kind: 'other' }
    }
    // Chained matchers and locator builders, such as expect(input).toHaveValue('a') or items.nth(0).
    return { kind: 'neutral' }
  }

  // Classifies a statement by the calls it makes, without entering callbacks such as waitFor(() => ...).
  const classifyNode = (node: ESTree.Node): StatementInfo => {
    if (isFunctionNode(node)) {
      return { kind: 'neutral' }
    }
    let result: StatementInfo = { kind: 'neutral' }
    for (const child of getChildNodes(node, visitorKeys)) {
      const info = classifyNode(child)
      if (info.kind === 'other') {
        return info
      }
      if (info.kind === 'quickPick') {
        result = info
      }
    }
    if (node.type !== 'CallExpression') {
      return result
    }
    const info = classifyCall(node)
    return info.kind === 'neutral' ? result : info
  }

  const classifyStatement = (statement: ESTree.Node): StatementInfo => {
    if (statement.type !== 'ExpressionStatement' && statement.type !== 'VariableDeclaration') {
      // Control flow between the quick pick action and the key press: not the simple sequence this rule is about.
      return { kind: 'other' }
    }
    return classifyNode(statement)
  }

  // Finds the last test API action before the statement, skipping assertions and locator declarations.
  const getPrecedingAction = (statement: ESTree.Node, block: ESTree.BlockStatement | ESTree.Program): StatementInfo | undefined => {
    const index = block.body.indexOf(statement as ESTree.Statement)
    for (const previous of block.body.slice(0, index).toReversed()) {
      const info = classifyStatement(previous)
      if (info.kind !== 'neutral') {
        return info
      }
    }
    return undefined
  }

  return {
    CallExpression(node: ESTree.CallExpression & Rule.NodeParentExtension): void {
      if (!isEnterPress(node)) {
        return
      }
      const awaited = node.parent.type === 'AwaitExpression' ? node.parent : node
      const statement = awaited.parent
      if (statement.type !== 'ExpressionStatement') {
        return
      }
      const block = statement.parent
      if (block.type !== 'BlockStatement' && block.type !== 'Program') {
        return
      }
      const preceding = getPrecedingAction(statement, block)
      if (preceding?.kind !== 'quickPick' || preceding.action === undefined) {
        return
      }
      const { namespaceText } = preceding
      const replacement = namespaceText === undefined ? undefined : `${namespaceText}.selectCurrentIndex()`
      context.report({
        data: { action: preceding.action },
        messageId: 'preferSelectCurrentIndex',
        node,
        suggest:
          replacement === undefined
            ? []
            : [
                {
                  data: { replacement },
                  fix: (fixer: Rule.RuleFixer): Rule.Fix => fixer.replaceText(node, replacement),
                  messageId: 'useSelectCurrentIndex',
                },
              ],
      })
    },
  }
}
