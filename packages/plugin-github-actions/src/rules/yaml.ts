import type { AST } from 'yaml-eslint-parser'

export const getPair = (mapping: AST.YAMLMapping, name: string): AST.YAMLPair | undefined => {
  return mapping.pairs.find((pair) => pair.key?.type === 'YAMLScalar' && pair.key.value === name)
}

export const getScalarString = (node: AST.YAMLContent | AST.YAMLWithMeta | null | undefined): string | undefined => {
  if (node?.type === 'YAMLScalar' && typeof node.value === 'string') {
    return node.value
  }
  return undefined
}

export const getMapping = (node: AST.YAMLContent | AST.YAMLWithMeta | null | undefined): AST.YAMLMapping | undefined => {
  return node?.type === 'YAMLMapping' ? node : undefined
}

// Returns the action name of a `uses` value without its version, for example `actions/cache` for `actions/cache@v6`.
export const getActionName = (uses: string): string => {
  const atIndex = uses.indexOf('@')
  return (atIndex === -1 ? uses : uses.slice(0, atIndex)).toLowerCase()
}

export interface ActionStep {
  readonly actionName: string
  readonly step: AST.YAMLMapping
  readonly uses: AST.YAMLScalar
  readonly withMapping: AST.YAMLMapping | undefined
  readonly withPair: AST.YAMLPair | undefined
}

// Returns step information when the mapping is a workflow step that uses an action.
export const getActionStep = (step: AST.YAMLMapping): ActionStep | undefined => {
  const usesPair = getPair(step, 'uses')
  const uses = usesPair?.value
  if (uses?.type !== 'YAMLScalar' || typeof uses.value !== 'string') {
    return undefined
  }
  const withPair = getPair(step, 'with')
  return {
    actionName: getActionName(uses.value),
    step,
    uses,
    withMapping: getMapping(withPair?.value),
    withPair,
  }
}
