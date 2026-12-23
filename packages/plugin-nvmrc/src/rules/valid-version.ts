import type { Rule } from 'eslint'
import type * as ESTree from 'estree'
import type { SemVer } from 'semver'
import semver from 'semver'

const defaultMinimumVersion = '20.0.0'
// Keep this at a release that nvmrc/insecure-version accepts; test/valid-version.test.ts checks both rules against it.
export const defaultMaximumVersion = '26.15.1'
const defaultBadVersions = ['24.16.0']

interface InsecureVersionAdvisory {
  readonly cve: string
  readonly fixedVersions: string
  readonly ranges: readonly string[]
}

// Checked in order: the first advisory whose range matches is reported. Node 26 below 26.15.1 is listed first because
// 26.15.1 fixes both advisories, so it is the release to recommend there.
const insecureVersionAdvisories: readonly InsecureVersionAdvisory[] = [
  {
    cve: 'CVE-2026-143945',
    fixedVersions: '26.15.1',
    ranges: ['>=26 <26.15.1'],
  },
  {
    cve: 'CVE-2026-111497',
    fixedVersions: '22.23.4, 24.22.1, or 26.12.1',
    ranges: ['<22.23.4', '>=23 <24', '>=24 <24.22.1', '>=25 <26'],
  },
]

const findInsecureVersionAdvisory = (version: SemVer): InsecureVersionAdvisory | undefined => {
  return insecureVersionAdvisories.find((advisory) => advisory.ranges.some((range) => semver.satisfies(version, range)))
}

const versionPattern = String.raw`^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$`

interface RuleOptions {
  readonly badVersions?: readonly string[]
  readonly maximumVersion?: string
  readonly minimumVersion?: string
}

const parseVersion = (value: string): SemVer | undefined => {
  const version = semver.parse(value.trim())
  if (!version || version.prerelease.length > 0 || version.build.length > 0) {
    return undefined
  }
  return version
}

const compareVersion = (a: SemVer, b: SemVer): number => {
  return semver.compare(a, b)
}

const getRuleOptions = (context: Rule.RuleContext): Required<RuleOptions> => {
  const [options = {}] = context.options as [RuleOptions?]
  return {
    badVersions: options.badVersions ?? defaultBadVersions,
    maximumVersion: options.maximumVersion ?? defaultMaximumVersion,
    minimumVersion: options.minimumVersion ?? defaultMinimumVersion,
  }
}

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow invalid or unsupported .nvmrc versions',
  },

  messages: {
    badVersion: '.nvmrc version {{value}} is not allowed',
    invalidVersion: 'Invalid .nvmrc version: {{value}}',
    versionTooNew: '.nvmrc version {{value}} is newer than {{maximumVersion}}',
    versionTooOld: '.nvmrc version {{value}} is older than {{minimumVersion}}',
  },

  schema: [
    {
      additionalProperties: false,
      properties: {
        badVersions: {
          items: {
            pattern: versionPattern,
            type: 'string',
          },
          type: 'array',
          uniqueItems: true,
        },
        maximumVersion: {
          pattern: versionPattern,
          type: 'string',
        },
        minimumVersion: {
          pattern: versionPattern,
          type: 'string',
        },
      },
      type: 'object',
    },
  ],

  type: 'problem',
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const { parserServices } = context.sourceCode
  if (!parserServices?.isNvmrc) {
    return {}
  }

  return {
    Program(node: ESTree.Program): void {
      const value = context.sourceCode.text.trim()
      const version = parseVersion(value)
      if (!version) {
        context.report({
          data: {
            value,
          },
          messageId: 'invalidVersion',
          node,
        })
        return
      }

      const options = getRuleOptions(context)
      const minimumVersion = parseVersion(options.minimumVersion) ?? parseVersion(defaultMinimumVersion)!
      const maximumVersion = parseVersion(options.maximumVersion) ?? parseVersion(defaultMaximumVersion)!
      const badVersions = new Set(options.badVersions.map((badVersion) => parseVersion(badVersion)?.version ?? badVersion))

      if (badVersions.has(version.version)) {
        context.report({
          data: {
            value: version.version,
          },
          messageId: 'badVersion',
          node,
        })
        return
      }

      if (compareVersion(version, minimumVersion) < 0) {
        context.report({
          data: {
            minimumVersion: minimumVersion.version,
            value: version.version,
          },
          messageId: 'versionTooOld',
          node,
        })
        return
      }

      if (compareVersion(version, maximumVersion) > 0) {
        context.report({
          data: {
            maximumVersion: maximumVersion.version,
            value: version.version,
          },
          messageId: 'versionTooNew',
          node,
        })
      }
    },
  }
}

export const insecureVersionRule: Rule.RuleModule = {
  create(context: Rule.RuleContext): Rule.RuleListener {
    const { parserServices } = context.sourceCode
    if (!parserServices?.isNvmrc) {
      return {}
    }

    return {
      Program(node: ESTree.Program): void {
        const value = context.sourceCode.text.trim()
        const version = parseVersion(value)
        const advisory = version && findInsecureVersionAdvisory(version)
        if (!version || !advisory) {
          return
        }
        context.report({
          data: {
            cve: advisory.cve,
            fixedVersions: advisory.fixedVersions,
            value: version.version,
          },
          messageId: 'insecureVersion',
          node,
        })
      },
    }
  },
  meta: {
    docs: {
      description: 'Disallow Node.js versions affected by known security vulnerabilities',
    },
    messages: {
      insecureVersion: '.nvmrc version {{value}} is affected by {{cve}}; use a fixed Node.js release ({{fixedVersions}}) or newer',
    },
    schema: [],
    type: 'problem',
  },
}
