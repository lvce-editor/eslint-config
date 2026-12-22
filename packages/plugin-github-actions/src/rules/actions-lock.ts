import type { Rule } from 'eslint'
import type { AST } from 'yaml-eslint-parser'
import { getSourceCode } from 'eslint-compat-utils'
import { readFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { getStaticYAMLValue, parseYAML } from 'yaml-eslint-parser'

const lockFileName = 'actions.lock'

interface ActionsLock {
  readonly dependencies: Readonly<Record<string, unknown>>
  readonly workflows: Readonly<Record<string, readonly string[] | null>>
}

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Require an up to date GitHub Actions lockfile',
  },

  messages: {
    invalidLockfile: '.github/workflows/actions.lock is invalid. Run `gh actions-lock --no-narrow` to regenerate it.',
    missingAction: '{{value}} is not locked in .github/workflows/actions.lock. Run `gh actions-lock --no-narrow` to update it.',
    missingLockfile: '.github/workflows/actions.lock is missing. Run `gh actions-lock --no-narrow` to create it.',
    missingWorkflow: 'This workflow is missing in .github/workflows/actions.lock. Run `gh actions-lock --no-narrow` to update it.',
    unusedAction: '.github/workflows/actions.lock locks {{value}}, which this workflow does not use. Run `gh actions-lock --no-narrow` to update it.',
  },

  type: 'problem',
}

const isObject = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const readLockFile = (path: string): string | undefined => {
  try {
    return readFileSync(path, 'utf8')
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      return undefined
    }
    throw error
  }
}

const parseLockFile = (content: string): ActionsLock | undefined => {
  try {
    const value: unknown = getStaticYAMLValue(parseYAML(content))
    if (!isObject(value) || !isObject(value.workflows) || !isObject(value.dependencies)) {
      return undefined
    }
    return value as unknown as ActionsLock
  } catch {
    return undefined
  }
}

const isSameRepositoryAction = (value: string): boolean => {
  return value.startsWith('$/')
}

// The lockfile only contains actions from other repositories. It has one entry per repository
// and ref: actions/cache/restore@v6 is locked as actions/cache@v6, with a lowercase repository name.
const getLockKey = (value: string): string | undefined => {
  if (value.startsWith('.') || value.startsWith('docker://') || isSameRepositoryAction(value)) {
    return undefined
  }
  const atIndex = value.lastIndexOf('@')
  const [owner, repo] = value.slice(0, atIndex).split('/', 2)
  if (atIndex === -1 || !owner || !repo) {
    return undefined
  }
  return `${owner}/${repo}`.toLowerCase() + value.slice(atIndex)
}

const isScalarKey = (pair: AST.YAMLPair, name: string): boolean => {
  return pair.key?.type === 'YAMLScalar' && pair.key.value === name
}

// jobs.<id>.uses calls a reusable workflow, which the lockfile doesn't cover
const isStepPair = (pair: AST.YAMLPair): boolean => {
  const steps = pair.parent.parent
  return steps.type === 'YAMLSequence' && steps.parent.type === 'YAMLPair' && isScalarKey(steps.parent, 'steps')
}

export const create = (context: Rule.RuleContext): { 'Program:exit'?: (node: Rule.Node) => void; YAMLPair?: (node: AST.YAMLPair) => void } => {
  const sourceCode = getSourceCode(context)
  if (!sourceCode.parserServices?.isYAML) {
    return {}
  }

  const usedActions: { readonly key: string; readonly node: AST.YAMLNode; readonly value: string }[] = []
  let hasSameRepositoryAction = false

  return {
    'Program:exit'(node): void {
      const fileName = context.physicalFilename
      const content = readLockFile(join(dirname(fileName), lockFileName))
      if (content === undefined) {
        context.report({ messageId: 'missingLockfile', node })
        return
      }
      const lock = parseLockFile(content)
      if (!lock) {
        context.report({ messageId: 'invalidLockfile', node })
        return
      }
      const workflowPath = `.github/workflows/${basename(fileName)}`
      if (!Object.hasOwn(lock.workflows, workflowPath)) {
        context.report({ messageId: 'missingWorkflow', node })
        return
      }
      const lockedActions = new Set(lock.workflows[workflowPath])
      for (const { key, node: actionNode, value } of usedActions) {
        if (!lockedActions.has(key) || !Object.hasOwn(lock.dependencies, key)) {
          context.report({ data: { value }, messageId: 'missingAction', node: actionNode as unknown as Rule.Node })
        }
      }
      // Actions used by a same-repository action are also listed for the workflow
      if (hasSameRepositoryAction) {
        return
      }
      const usedKeys = new Set(usedActions.map((action) => action.key))
      for (const lockedAction of lockedActions) {
        if (!usedKeys.has(lockedAction)) {
          context.report({ data: { value: lockedAction }, messageId: 'unusedAction', node })
        }
      }
    },
    YAMLPair(node: AST.YAMLPair): void {
      if (!isScalarKey(node, 'uses') || node.value?.type !== 'YAMLScalar' || typeof node.value.value !== 'string' || !isStepPair(node)) {
        return
      }
      const { value } = node.value
      if (isSameRepositoryAction(value)) {
        hasSameRepositoryAction = true
        return
      }
      const key = getLockKey(value)
      if (key) {
        usedActions.push({ key, node: node.value, value })
      }
    },
  }
}
