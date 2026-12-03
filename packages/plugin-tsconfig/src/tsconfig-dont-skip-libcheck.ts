import type { MemberNode } from '@humanwhocodes/momoa'
import type { Rule } from 'eslint'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Enforce not skipping libCheck',
  },
  messages: {
    skipLibCheck: "Don't skip libcheck",
  },
  type: 'problem' as const,
}

export const create = (context: Rule.RuleContext): { readonly Member: (node: MemberNode) => void } => {
  return {
    Member(node: MemberNode): void {
      if (node.name.type !== 'String' || node.name.value !== 'compilerOptions' || node.value.type !== 'Object') {
        return
      }
      const { members } = node.value
      for (const member of members) {
        if (member.name.type !== 'String' || member.name.value !== 'skipLibCheck') {
          continue
        }
        if (member.value.type === 'Boolean' && member.value.value === true) {
          context.report({
            loc: member.name.loc,
            messageId: 'skipLibCheck',
          })
        }
        return
      }
    },
  }
}
