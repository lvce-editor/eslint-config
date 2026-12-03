import type { AST, Rule } from 'eslint'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Require lowercase values for case-insensitive compiler options',
  },
  fixable: 'code',
  messages: {
    consistentOptionCasing: 'Use lowercase "{{expected}}" instead of "{{actual}}" for {{option}}',
  },
  type: 'suggestion' as const,
}

// TypeScript treats these values case-insensitively. Lowercase matches what tsc --init generates.
const caseInsensitiveOptions = new Set(['jsx', 'lib', 'module', 'moduleDetection', 'moduleResolution', 'newLine', 'target'])

interface JsonNode {
  readonly elements?: readonly JsonNode[]
  readonly loc: AST.SourceLocation
  readonly members?: readonly JsonMember[]
  readonly type: string
  readonly value?: unknown
}

interface JsonMember {
  readonly name: JsonNode
  readonly value: JsonNode
}

const getStringNodes = (node: JsonNode): readonly JsonNode[] => {
  if (node.type === 'String') {
    return [node]
  }
  if (node.type === 'Array') {
    return (node.elements ?? [])
      .map((element) => (element.type === 'Element' ? (element.value as JsonNode) : element))
      .filter((element) => element.type === 'String')
  }
  return []
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  return {
    Member(node: JsonMember): void {
      if (node.name.type !== 'String' || node.name.value !== 'compilerOptions' || node.value.type !== 'Object') {
        return
      }
      const members = node.value.members ?? []
      for (const member of members) {
        const option = member.name.value
        if (typeof option !== 'string' || member.name.type !== 'String' || !caseInsensitiveOptions.has(option)) {
          continue
        }
        for (const stringNode of getStringNodes(member.value)) {
          const actual = stringNode.value
          if (typeof actual !== 'string' || actual === actual.toLowerCase()) {
            continue
          }
          const expected = actual.toLowerCase()
          context.report({
            data: { actual, expected, option },
            fix: (fixer) => fixer.replaceText(stringNode, JSON.stringify(expected)),
            loc: stringNode.loc,
            messageId: 'consistentOptionCasing',
          })
        }
      }
    },
  } as unknown as Rule.RuleListener
}
