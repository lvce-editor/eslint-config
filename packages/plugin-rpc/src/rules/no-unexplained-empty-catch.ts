import type { Rule, SourceCode } from 'eslint'
import type * as ESTree from 'estree'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Require a comment that gives a reason in an empty catch block',
  },
  messages: {
    missingReason:
      'This empty {{kind}} discards the error without saying why. Handle the error, or add a comment that explains why it is safe to ignore.',
    weakReason: 'The comment `{{comment}}` does not say why the error can be ignored. Handle the error, or explain why it is safe to ignore.',
  },
  schema: [],
  type: 'suggestion',
}

// Words that only restate that the error is ignored. A comment made up of nothing but these words gives no reason.
const fillerWords = new Set([
  'a',
  'all',
  'an',
  'and',
  'any',
  'anyway',
  'be',
  'blank',
  'block',
  'catch',
  'caught',
  'continue',
  'deliberate',
  'deliberately',
  'do',
  'does',
  'doing',
  'e',
  'empty',
  'err',
  'error',
  'errors',
  'exception',
  'exceptions',
  'failure',
  'failures',
  'fine',
  'fixme',
  'here',
  'ignore',
  'ignored',
  'ignores',
  'ignoring',
  'intentional',
  'intentionally',
  'is',
  'it',
  'just',
  'left',
  'no',
  'noop',
  'nop',
  'nothing',
  'of',
  'ok',
  'okay',
  'on',
  'op',
  'pass',
  'purpose',
  'purposely',
  'regardless',
  'silence',
  'silenced',
  'silent',
  'silently',
  'skip',
  'skipped',
  'suppress',
  'suppressed',
  'swallow',
  'swallowed',
  'swallowing',
  'that',
  'the',
  'them',
  'this',
  'to',
  'todo',
  'we',
])

// Comments for tools (linters, coverage, type checker) are instructions, not explanations.
const directivePattern = /^[\s*]*(?:eslint-|eslint\s|istanbul\s|c8\s|v8\s|@ts-|prettier-ignore|biome-ignore|oxlint-)/

const wordPattern = /[\p{L}\p{N}]+/gu

const maxQuotedCommentLength = 40

const isDirective = (comment: ESTree.Comment): boolean => {
  return directivePattern.test(comment.value)
}

const getWords = (text: string): readonly string[] => {
  // Apostrophes are removed first so that `don't` is one word and not the filler-looking `don` and `t`.
  return text.toLowerCase().replaceAll(/['’`]/g, '').match(wordPattern) ?? []
}

const isFiller = (word: string): boolean => {
  return fillerWords.has(word) || /^\d+$/.test(word)
}

const givesReason = (comments: readonly ESTree.Comment[]): boolean => {
  return comments.some((comment) => getWords(comment.value).some((word) => !isFiller(word)))
}

const getCommentText = (comments: readonly ESTree.Comment[]): string => {
  const text = comments
    // The leading asterisks of the lines of a JSDoc comment are not part of its text.
    .map((comment) =>
      comment.value
        .split('\n')
        .map((line) => line.trim().replace(/^\*+/, '').trim())
        .filter(Boolean)
        .join(' '),
    )
    .filter(Boolean)
    .join(' ')
  if (text.length > maxQuotedCommentLength) {
    return `${text.slice(0, maxQuotedCommentLength).trimEnd()}...`
  }
  return text
}

const isFunction = (node: ESTree.Node | undefined): node is ESTree.ArrowFunctionExpression | ESTree.FunctionExpression => {
  return node !== undefined && (node.type === 'ArrowFunctionExpression' || node.type === 'FunctionExpression')
}

// `promise.catch(() => {})`: the only argument is a function whose body is a block.
const getPromiseCatchBody = (node: ESTree.CallExpression): ESTree.BlockStatement | undefined => {
  const { callee } = node
  if (
    callee.type !== 'MemberExpression' ||
    callee.computed ||
    callee.property.type !== 'Identifier' ||
    callee.property.name !== 'catch' ||
    node.arguments.length !== 1
  ) {
    return undefined
  }
  const [handler] = node.arguments
  if (!isFunction(handler) || handler.body.type !== 'BlockStatement') {
    return undefined
  }
  return handler.body
}

const getParent = (node: ESTree.Node): ESTree.Node | undefined => {
  return (node as ESTree.Node & Partial<Rule.NodeParentExtension>).parent
}

const isStatement = (node: ESTree.Node): boolean => {
  return node.type.endsWith('Statement') || node.type.endsWith('Declaration')
}

// The statement that contains the node, including a leading `export`.
const getStatement = (node: ESTree.Node): ESTree.Node => {
  let current = node
  while (!isStatement(current)) {
    const parent = getParent(current)
    if (!parent) {
      return current
    }
    current = parent
  }
  const parent = getParent(current)
  if (parent && (parent.type === 'ExportNamedDeclaration' || parent.type === 'ExportDefaultDeclaration')) {
    return parent
  }
  return current
}

const getStartLine = (node: ESTree.Comment | ESTree.Node): number => {
  return node.loc?.start.line ?? 0
}

const getEndLine = (node: ESTree.Comment | ESTree.Node): number => {
  return node.loc?.end.line ?? 0
}

// A one-line `promise.catch(() => {})` is usually explained by the comment lines directly above its statement, without
// a blank line in between, or by a comment at the end of its last line.
const getStatementComments = (sourceCode: SourceCode, statement: ESTree.Node): readonly ESTree.Comment[] => {
  const result: ESTree.Comment[] = []
  let line = getStartLine(statement)
  for (const comment of sourceCode.getCommentsBefore(statement).toReversed()) {
    if (getEndLine(comment) !== line - 1) {
      break
    }
    result.push(comment)
    line = getStartLine(comment)
  }
  const endLine = getEndLine(statement)
  for (const comment of sourceCode.getCommentsAfter(statement)) {
    if (getStartLine(comment) === endLine) {
      result.push(comment)
    }
  }
  return result
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const { sourceCode } = context

  const check = (body: ESTree.BlockStatement, kind: string, outerComments: readonly ESTree.Comment[]): void => {
    const comments = sourceCode.getCommentsInside(body).filter((comment) => !isDirective(comment))
    if (givesReason(comments) || givesReason(outerComments.filter((comment) => !isDirective(comment)))) {
      return
    }
    const comment = getCommentText(comments)
    if (comment) {
      context.report({
        data: {
          comment,
        },
        messageId: 'weakReason',
        node: body,
      })
      return
    }
    context.report({
      data: {
        kind,
      },
      messageId: 'missingReason',
      node: body,
    })
  }

  return {
    CallExpression(node): void {
      const body = getPromiseCatchBody(node)
      if (body?.body.length === 0) {
        check(body, '`.catch()` callback', getStatementComments(sourceCode, getStatement(node)))
      }
    },
    CatchClause(node): void {
      if (node.body.body.length === 0) {
        check(node.body, 'catch block', [])
      }
    },
  }
}
