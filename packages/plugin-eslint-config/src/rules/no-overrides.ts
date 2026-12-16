import type { DocumentNode } from '@humanwhocodes/momoa'
import type { Rule } from 'eslint'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow a top-level "overrides" field in package.json',
  },
  messages: {
    noOverrides: 'Avoid package.json "overrides". Fix the dependency in the upstream lvce-editor repository instead.',
  },
  schema: [],
  type: 'problem',
}

export const create = (context: Rule.RuleContext): { readonly Document: (node: DocumentNode) => void } => {
  return {
    Document(node: DocumentNode): void {
      if (node.body.type !== 'Object') {
        return
      }
      for (const member of node.body.members) {
        if (member.name.type === 'String' && member.name.value === 'overrides') {
          context.report({ loc: member.name.loc, messageId: 'noOverrides' })
        }
      }
    },
  }
}
