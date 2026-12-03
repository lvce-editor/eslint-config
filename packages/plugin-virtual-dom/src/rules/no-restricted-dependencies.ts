import type { DocumentNode } from '@humanwhocodes/momoa'
import type { Rule } from 'eslint'
import { subset, validRange } from 'semver'

const defaultRestrictions: Readonly<Record<string, string | false>> = {
  // Low-level transports; @lvce-editor/rpc wraps both.
  '@lvce-editor/ipc': false,
  '@lvce-editor/json-rpc': false,
  // Minimum supported major versions of shared LVCE packages.
  '@lvce-editor/rpc': '>=6.0.0',
  '@lvce-editor/rpc-registry': '>=9.0.0',
  '@lvce-editor/virtual-dom-worker': '>=11.0.0',
  eslint: '<11.0.0-0',
  typescript: '>=6.0.0-0 <7.0.0-0',
}

const forbiddenHints: Readonly<Record<string, string>> = {
  '@lvce-editor/ipc': ' Use @lvce-editor/rpc instead.',
  '@lvce-editor/json-rpc': ' Use @lvce-editor/rpc instead.',
}
const dependencySections = new Set(['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies'])

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow dependencies and version ranges outside the supported versions',
  },
  messages: {
    forbidden: 'Dependency "{{name}}" is not allowed.{{hint}}',
    unsupported: 'Dependency "{{name}}" must use a version range within "{{allowed}}"; received "{{version}}".',
  },
  schema: [
    {
      additionalProperties: false,
      properties: {
        restrictions: {
          additionalProperties: {
            anyOf: [{ minLength: 1, type: 'string' }, { enum: [false] }],
          },
          type: 'object',
        },
      },
      type: 'object',
    },
  ],
  type: 'problem',
}

export const create = (context: Rule.RuleContext): { readonly Document: (node: DocumentNode) => void } => {
  const restrictions: Readonly<Record<string, string | false>> = { ...defaultRestrictions, ...context.options[0]?.restrictions }
  for (const [name, allowed] of Object.entries(restrictions)) {
    if (allowed !== false && !validRange(allowed)) {
      throw new Error(`Invalid allowed version range for dependency "${name}": ${allowed}`)
    }
  }
  return {
    Document(node: DocumentNode): void {
      if (node.body.type !== 'Object') {
        return
      }
      for (const section of node.body.members) {
        if (section.name.type !== 'String' || !dependencySections.has(section.name.value) || section.value.type !== 'Object') {
          continue
        }
        for (const dependency of section.value.members) {
          if (dependency.name.type !== 'String') {
            continue
          }
          const name = dependency.name.value
          if (!Object.hasOwn(restrictions, name)) {
            continue
          }
          const allowed = restrictions[name]
          if (allowed === false) {
            context.report({ data: { hint: forbiddenHints[name] ?? '', name }, loc: dependency.name.loc, messageId: 'forbidden' })
          } else {
            const version = 'value' in dependency.value ? dependency.value.value : undefined
            if (typeof version !== 'string' || !validRange(version) || !subset(version, allowed, { includePrerelease: true })) {
              context.report({
                data: { allowed, name, version: String(version) },
                loc: dependency.value.loc,
                messageId: 'unsupported',
              })
            }
          }
        }
      }
    },
  }
}
