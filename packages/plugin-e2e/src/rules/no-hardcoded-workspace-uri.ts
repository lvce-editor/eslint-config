import type { Rule } from 'eslint'
import type * as ESTree from 'estree'
import { getStringParts } from './ast.ts'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow hardcoded memfs URIs in E2E tests that use FileSystem.getTmpDir()',
  },
  messages: {
    noHardcodedWorkspaceUri: 'Do not hardcode memfs:// URIs. Build them from the FileSystem.getTmpDir() result instead.',
  },
  type: 'problem',
}

const isGetTmpDirCall = (node: ESTree.CallExpression): boolean => {
  const { callee } = node
  if (callee.type === 'Identifier') {
    return callee.name === 'getTmpDir'
  }
  return callee.type === 'MemberExpression' && !callee.computed && callee.property.type === 'Identifier' && callee.property.name === 'getTmpDir'
}

const containsMemfsUri = (node: ESTree.Node): boolean => {
  return getStringParts(node)?.some((part) => part.includes('memfs://')) ?? false
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const candidates: ESTree.Node[] = []
  let usesTmpDir = false

  return {
    CallExpression(node: ESTree.CallExpression): void {
      if (isGetTmpDirCall(node)) {
        usesTmpDir = true
      }
    },
    Literal(node: ESTree.Literal): void {
      if (containsMemfsUri(node)) {
        candidates.push(node)
      }
    },
    'Program:exit'(): void {
      if (!usesTmpDir) {
        return
      }
      for (const node of candidates) {
        context.report({
          messageId: 'noHardcodedWorkspaceUri',
          node,
        })
      }
    },
    TemplateLiteral(node: ESTree.TemplateLiteral): void {
      if (containsMemfsUri(node)) {
        candidates.push(node)
      }
    },
  }
}
