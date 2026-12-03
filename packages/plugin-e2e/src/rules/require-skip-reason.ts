import type { AST, Rule } from 'eslint'
import type * as ESTree from 'estree'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Require a comment explaining why an E2E test is skipped',
  },
  messages: {
    requireSkipReason: 'Explain why the test is skipped in a comment directly above the skip export or at the end of its line.',
  },
  type: 'suggestion',
}

const directivePattern = /^(?:eslint\b|eslint-|global\s|globals\s|exported\s|@ts-|cspell:|prettier-ignore\b)/

type Comment = ESTree.Comment

const isReasonComment = (comment: Comment): boolean => {
  const text = comment.value.replaceAll('*', '').trim()
  return text.length > 0 && !directivePattern.test(text)
}

const isDisabledSkip = (init: ESTree.Expression | null | undefined): boolean => {
  if (!init) {
    return true
  }
  return init.type === 'Literal' && (init.value === 0 || init.value === false)
}

const isSkipDeclaration = (node: ESTree.ExportNamedDeclaration): boolean => {
  const { declaration } = node
  if (declaration?.type !== 'VariableDeclaration') {
    return false
  }
  return declaration.declarations.some(
    (declarator) => declarator.id.type === 'Identifier' && declarator.id.name === 'skip' && !isDisabledSkip(declarator.init),
  )
}

const getLine = (location: AST.SourceLocation | null | undefined, edge: 'end' | 'start'): number => {
  return location?.[edge].line ?? -1
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const { sourceCode } = context

  const hasLeadingReason = (node: ESTree.Node): boolean => {
    const comments = sourceCode.getCommentsBefore(node)
    let expectedEndLine = getLine(node.loc, 'start') - 1
    for (let index = comments.length - 1; index >= 0; index--) {
      const comment = comments[index]
      if (getLine(comment.loc, 'end') !== expectedEndLine) {
        return false
      }
      if (isReasonComment(comment)) {
        return true
      }
      expectedEndLine = getLine(comment.loc, 'start') - 1
    }
    return false
  }

  const hasTrailingReason = (node: ESTree.Node): boolean => {
    const endLine = getLine(node.loc, 'end')
    return sourceCode.getCommentsAfter(node).some((comment) => getLine(comment.loc, 'start') === endLine && isReasonComment(comment))
  }

  const hasInlineReason = (node: ESTree.Node): boolean => {
    return sourceCode.getCommentsInside(node).some(isReasonComment)
  }

  return {
    ExportNamedDeclaration(node: ESTree.ExportNamedDeclaration): void {
      if (!isSkipDeclaration(node) || hasLeadingReason(node) || hasTrailingReason(node) || hasInlineReason(node)) {
        return
      }
      context.report({
        messageId: 'requireSkipReason',
        node,
      })
    },
  }
}
