import type { Rule } from 'eslint'
import type * as ESTree from 'estree'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow the low-level @lvce-editor/ipc and @lvce-editor/json-rpc packages in favor of @lvce-editor/rpc',
  },
  messages: {
    noLowLevelPackage: 'Do not import {{source}}. Use @lvce-editor/rpc, which wraps IPC and JSON-RPC handling.',
    useRpcReplacement: 'Do not import {{name}} from {{source}}. Use {{replacement}} from @lvce-editor/rpc instead.',
  },
  schema: [
    {
      additionalProperties: false,
      properties: {
        allow: {
          items: { type: 'string' },
          type: 'array',
        },
      },
      type: 'object',
    },
  ],
  type: 'suggestion',
}

const lowLevelPackages = ['@lvce-editor/ipc', '@lvce-editor/json-rpc']

// @lvce-editor/ipc classes and the @lvce-editor/rpc class that wraps the same transport.
const replacements: Readonly<Record<string, string>> = {
  IpcChildWithElectronMessagePort: 'ElectronMessagePortRpcClient',
  IpcChildWithElectronUtilityProcess: 'ElectronUtilityProcessRpcClient',
  IpcChildWithElectronWindow: 'ElectronWindowRpcClient',
  IpcChildWithMessagePort: 'MessagePortRpcClient',
  IpcChildWithModuleWorker: 'WebWorkerRpcClient',
  IpcChildWithNodeForkedProcess: 'NodeForkedProcessRpcClient',
  IpcChildWithNodeWorker: 'NodeWorkerRpcClient',
  IpcChildWithWebSocket: 'NodeWebSocketRpcClient',
  IpcParentWithElectronUtilityProcess: 'ElectronUtilityProcessRpcParent',
  IpcParentWithMessagePort: 'MessagePortRpcParent',
  IpcParentWithModuleWorker: 'ModuleWorkerRpcParent',
  IpcParentWithNodeForkedProcess: 'NodeForkedProcessRpcParent',
  IpcParentWithNodeWorker: 'NodeWorkerRpcParent',
  IpcParentWithWebSocket: 'WebSocketRpcParent',
}

const getPackageName = (source: string): string | undefined => {
  return lowLevelPackages.find((name) => source === name || source.startsWith(`${name}/`))
}

const getImportedName = (specifier: ESTree.ImportSpecifier | ESTree.ExportSpecifier, key: 'imported' | 'local'): string | undefined => {
  const node = key === 'imported' && specifier.type === 'ImportSpecifier' ? specifier.imported : specifier.local
  if (node.type === 'Identifier') {
    return node.name
  }
  return typeof node.value === 'string' ? node.value : undefined
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const [options] = context.options as [{ readonly allow?: readonly string[] }?]
  const allowed = new Set(options?.allow)

  const getReportedPackage = (source: ESTree.Node | null | undefined): string | undefined => {
    if (source?.type !== 'Literal' || typeof source.value !== 'string') {
      return undefined
    }
    const packageName = getPackageName(source.value)
    return packageName && !allowed.has(packageName) ? packageName : undefined
  }

  const reportSpecifiers = (
    node: ESTree.ExportNamedDeclaration | ESTree.ImportDeclaration,
    source: string,
    specifiers: readonly (ESTree.ExportSpecifier | ESTree.ImportDeclaration['specifiers'][number])[],
  ): void => {
    let reported = false
    for (const specifier of specifiers) {
      if (specifier.type !== 'ImportSpecifier' && specifier.type !== 'ExportSpecifier') {
        continue
      }
      const name = getImportedName(specifier, specifier.type === 'ImportSpecifier' ? 'imported' : 'local')
      const replacement = name === undefined ? undefined : replacements[name]
      if (!replacement) {
        continue;
      }

      reported = true
      context.report({
        data: { name: name ?? '', replacement, source },
        messageId: 'useRpcReplacement',
        node: specifier,
      })
    }
    if (!reported) {
      context.report({
        data: { source },
        messageId: 'noLowLevelPackage',
        node: node.source ?? node,
      })
    }
  }

  return {
    ExportAllDeclaration(node: ESTree.ExportAllDeclaration): void {
      const source = getReportedPackage(node.source)
      if (source) {
        context.report({ data: { source }, messageId: 'noLowLevelPackage', node: node.source })
      }
    },
    ExportNamedDeclaration(node: ESTree.ExportNamedDeclaration): void {
      const source = getReportedPackage(node.source)
      if (source) {
        reportSpecifiers(node, source, node.specifiers)
      }
    },
    ImportDeclaration(node: ESTree.ImportDeclaration): void {
      const source = getReportedPackage(node.source)
      if (source) {
        reportSpecifiers(node, source, node.specifiers)
      }
    },
    ImportExpression(node: ESTree.ImportExpression): void {
      const source = getReportedPackage(node.source)
      if (source) {
        context.report({ data: { source }, messageId: 'noLowLevelPackage', node: node.source })
      }
    },
  }
}
