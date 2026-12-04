import type { DocumentNode, StringNode } from '@humanwhocodes/momoa'
import type { Rule } from 'eslint'

const dependencySections = new Set(['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies'])

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow declaring Playwright alongside @lvce-editor/test-with-playwright',
  },
  messages: {
    redundant: 'Remove the direct "playwright" dependency. "@lvce-editor/test-with-playwright" already supplies Playwright.',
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
      let hasTestWithPlaywright = false
      const playwrightDeclarations: StringNode[] = []
      for (const section of node.body.members) {
        if (section.name.type !== 'String' || !dependencySections.has(section.name.value) || section.value.type !== 'Object') {
          continue
        }
        for (const dependency of section.value.members) {
          const { name } = dependency
          if (name.type !== 'String') {
            continue
          }
          if (name.value === '@lvce-editor/test-with-playwright') {
            hasTestWithPlaywright = true
          } else if (name.value === 'playwright') {
            playwrightDeclarations.push(name)
          }
        }
      }
      if (hasTestWithPlaywright) {
        for (const name of playwrightDeclarations) {
          context.report({ loc: name.loc, messageId: 'redundant' })
        }
      }
    },
  }
}
