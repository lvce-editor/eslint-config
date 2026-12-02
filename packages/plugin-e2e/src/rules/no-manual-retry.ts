import type { Rule, SourceCode } from 'eslint'
import type * as ESTree from 'estree'
import { getChildNodes, isFunctionNode } from './ast.ts'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow manual retry and polling loops in E2E tests',
  },
  messages: {
    noExpectInTryCatch: 'Do not catch expect(...) failures to retry them. expect(...) already waits until the condition is met.',
    noPollingLoop: 'Do not poll in a loop. Assert the observable condition with expect(...), which retries automatically.',
  },
  type: 'problem',
}

type LoopNode = ESTree.DoWhileStatement | ESTree.ForStatement | ESTree.WhileStatement

interface LoopBodyInfo {
  hasAwait: boolean
  hasBreak: boolean
}

const isBreakableNode = (node: ESTree.Node): boolean => {
  return (
    node.type === 'DoWhileStatement' ||
    node.type === 'ForInStatement' ||
    node.type === 'ForOfStatement' ||
    node.type === 'ForStatement' ||
    node.type === 'SwitchStatement' ||
    node.type === 'WhileStatement'
  )
}

const scanLoopBody = (node: ESTree.Node, visitorKeys: SourceCode.VisitorKeys, breakTargetsLoop: boolean, info: LoopBodyInfo): void => {
  if (isFunctionNode(node)) {
    return
  }
  if (node.type === 'AwaitExpression') {
    info.hasAwait = true
  }
  if (breakTargetsLoop && node.type === 'BreakStatement' && !node.label) {
    info.hasBreak = true
  }
  const childBreakTargetsLoop = breakTargetsLoop && !isBreakableNode(node)
  for (const child of getChildNodes(node, visitorKeys)) {
    scanLoopBody(child, visitorKeys, childBreakTargetsLoop, info)
  }
}

const isClockCall = (node: ESTree.Node): boolean => {
  return (
    node.type === 'CallExpression' &&
    node.callee.type === 'MemberExpression' &&
    !node.callee.computed &&
    node.callee.object.type === 'Identifier' &&
    (node.callee.object.name === 'Date' || node.callee.object.name === 'performance') &&
    node.callee.property.type === 'Identifier' &&
    node.callee.property.name === 'now'
  )
}

const containsClockCall = (node: ESTree.Node | null | undefined, visitorKeys: SourceCode.VisitorKeys): boolean => {
  if (!node || isFunctionNode(node)) {
    return false
  }
  if (isClockCall(node)) {
    return true
  }
  return getChildNodes(node, visitorKeys).some((child) => containsClockCall(child, visitorKeys))
}

const isPollingLoop = (node: LoopNode, visitorKeys: SourceCode.VisitorKeys): boolean => {
  const info: LoopBodyInfo = { hasAwait: false, hasBreak: false }
  scanLoopBody(node.body, visitorKeys, true, info)
  if (!info.hasAwait) {
    return false
  }
  return info.hasBreak || containsClockCall(node.test, visitorKeys)
}

const isExpectCall = (node: ESTree.CallExpression): boolean => {
  const { callee } = node
  if (callee.type === 'Identifier') {
    return callee.name === 'expect'
  }
  return callee.type === 'MemberExpression' && !callee.computed && callee.property.type === 'Identifier' && callee.property.name === 'expect'
}

// A catch clause that always ends by rethrowing only rewraps the failure; it cannot retry or swallow it.
const alwaysRethrows = (handler: ESTree.CatchClause): boolean => {
  return handler.body.body.at(-1)?.type === 'ThrowStatement'
}

const isInsideTryWithCatch = (node: ESTree.Node, ancestors: readonly ESTree.Node[]): boolean => {
  let child: ESTree.Node = node
  for (let index = ancestors.length - 1; index >= 0; index--) {
    const ancestor = ancestors[index]
    if (isFunctionNode(ancestor)) {
      return false
    }
    if (ancestor.type === 'TryStatement' && ancestor.block === child && ancestor.handler && !alwaysRethrows(ancestor.handler)) {
      return true
    }
    child = ancestor
  }
  return false
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const { sourceCode } = context
  const { visitorKeys } = sourceCode

  const checkLoop = (node: LoopNode): void => {
    if (!isPollingLoop(node, visitorKeys)) {
      return
    }
    context.report({
      messageId: 'noPollingLoop',
      node,
    })
  }

  return {
    CallExpression(node: ESTree.CallExpression): void {
      if (!isExpectCall(node) || !isInsideTryWithCatch(node, sourceCode.getAncestors(node))) {
        return
      }
      context.report({
        messageId: 'noExpectInTryCatch',
        node,
      })
    },
    DoWhileStatement: checkLoop,
    ForStatement: checkLoop,
    WhileStatement: checkLoop,
  }
}
