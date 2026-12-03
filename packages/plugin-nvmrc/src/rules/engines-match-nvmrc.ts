import type { AST, Rule } from 'eslint'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import semver from 'semver'

const defaultMinimumVersion = '20.0.0'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Require package.json engines.node to agree with .nvmrc',
  },
  messages: {
    engineBelowMinimum: 'engines.node "{{range}}" allows Node.js {{lowest}}, which is older than the supported minimum {{minimumVersion}}',
    invalidRange: 'engines.node "{{range}}" is not a valid semver range',
    nvmrcOutsideEngines: '.nvmrc version {{nvmrc}} does not satisfy engines.node "{{range}}"',
  },
  schema: [
    {
      additionalProperties: false,
      properties: {
        minimumVersion: {
          pattern: String.raw`^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$`,
          type: 'string',
        },
      },
      type: 'object',
    },
  ],
  type: 'problem',
}

interface JsonNode {
  readonly body?: JsonNode
  readonly loc: AST.SourceLocation
  readonly members?: readonly JsonMember[]
  readonly type: string
  readonly value?: unknown
}

interface JsonMember {
  readonly name: JsonNode
  readonly value: JsonNode
}

const getMember = (node: JsonNode | undefined, name: string): JsonMember | undefined => {
  if (node?.type !== 'Object') {
    return undefined
  }
  return node.members?.find((member) => member.name.value === name)
}

const findNvmrc = (filename: string): string | undefined => {
  let directory = dirname(filename)
  while (true) {
    const candidate = join(directory, '.nvmrc')
    if (existsSync(candidate)) {
      return candidate
    }
    if (existsSync(join(directory, '.git'))) {
      return undefined
    }
    const parent = dirname(directory)
    if (parent === directory) {
      return undefined
    }
    directory = parent
  }
}

const readNvmrcVersion = (filename: string): semver.SemVer | undefined => {
  const nvmrcPath = findNvmrc(filename)
  if (!nvmrcPath) {
    return undefined
  }
  try {
    return semver.parse(readFileSync(nvmrcPath, 'utf8').trim().replace(/^v/, '')) ?? undefined
  } catch {
    return undefined
  }
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const [options] = context.options as [{ readonly minimumVersion?: string }?]
  const minimumVersion = options?.minimumVersion ?? defaultMinimumVersion

  return {
    Document(node: JsonNode): void {
      const nodeEngine = getMember(getMember(node.body, 'engines')?.value, 'node')?.value
      if (nodeEngine?.type !== 'String' || typeof nodeEngine.value !== 'string') {
        return
      }
      const range = nodeEngine.value
      if (!semver.validRange(range)) {
        context.report({ data: { range }, loc: nodeEngine.loc, messageId: 'invalidRange' })
        return
      }
      const lowest = semver.minVersion(range)
      if (lowest && semver.lt(lowest, minimumVersion)) {
        context.report({ data: { lowest: lowest.version, minimumVersion, range }, loc: nodeEngine.loc, messageId: 'engineBelowMinimum' })
      }
      const nvmrc = readNvmrcVersion(context.filename)
      if (nvmrc && !semver.satisfies(nvmrc, range)) {
        context.report({ data: { nvmrc: nvmrc.version, range }, loc: nodeEngine.loc, messageId: 'nvmrcOutsideEngines' })
      }
    },
  } as unknown as Rule.RuleListener
}
