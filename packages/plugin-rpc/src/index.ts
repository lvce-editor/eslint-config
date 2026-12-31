import type { Linter } from 'eslint'
import * as noDiscardedViewletCommands from './rules/no-discarded-viewlet-commands.ts'
import * as noDuplicateConstEnumValues from './rules/no-duplicate-const-enum-values.ts'
import * as noIndexTruthiness from './rules/no-index-truthiness.ts'
import * as noInvokeInLoop from './rules/no-invoke-in-loop.ts'
import * as noLazyRpcTryCatch from './rules/no-lazy-rpc-try-catch.ts'
import * as noLowLevelRpcPackages from './rules/no-low-level-rpc-packages.ts'
import * as noManualJsonRpcMessages from './rules/no-manual-json-rpc-messages.ts'
import * as noNonCloneableArgument from './rules/no-non-cloneable-argument.ts'
import * as noRepeatedPreferenceReads from './rules/no-repeated-preference-reads.ts'
import * as noRpcRegistryDestructuring from './rules/no-rpc-registry-destructuring.ts'
import * as noTopLevelAwaitInEntry from './rules/no-top-level-await-in-entry.ts'
import * as noUnawaitedPromiseBinding from './rules/no-unawaited-promise-binding.ts'
import * as noUnexplainedEmptyCatch from './rules/no-unexplained-empty-catch.ts'
import * as noUntypedInvokeResult from './rules/no-untyped-invoke-result.ts'
import * as preferRegistryMethod from './rules/prefer-registry-method.ts'
import * as preferUsingMockRpc from './rules/prefer-using-mock-rpc.ts'

const plugin = {
  configs: {},
  meta: {
    name: 'rpc',
    version: '0.0.1',
  },
  rules: {
    'no-discarded-viewlet-commands': noDiscardedViewletCommands,
    'no-invoke-in-loop': noInvokeInLoop,
    'no-lazy-rpc-try-catch': noLazyRpcTryCatch,
    'no-low-level-rpc-packages': noLowLevelRpcPackages,
    'no-manual-json-rpc-messages': noManualJsonRpcMessages,
    'no-non-cloneable-argument': noNonCloneableArgument,
    'no-renderer-worker-destructuring': noRpcRegistryDestructuring,
    'no-repeated-preference-reads': noRepeatedPreferenceReads,
    'no-rpc-registry-destructuring': noRpcRegistryDestructuring,
    'no-top-level-await-in-entry': noTopLevelAwaitInEntry,
    'no-unawaited-promise-binding': noUnawaitedPromiseBinding,
    'no-untyped-invoke-result': noUntypedInvokeResult,
    'prefer-registry-method': preferRegistryMethod,
    'prefer-using-mock-rpc': preferUsingMockRpc,
  },
}

const recommended: Linter.Config[] = [
  {
    files: ['**/*.{js,mjs,cjs,ts,mts,cts}'],
    plugins: {
      rpc: plugin,
    },
    rules: {
      'rpc/no-discarded-viewlet-commands': 'error',
      'rpc/no-lazy-rpc-try-catch': 'error',
      'rpc/no-low-level-rpc-packages': 'error',
      'rpc/no-manual-json-rpc-messages': 'error',
      'rpc/no-non-cloneable-argument': 'error',
      'rpc/no-rpc-registry-destructuring': 'error',
      'rpc/no-unawaited-promise-binding': 'error',
      'rpc/prefer-registry-method': 'error',
      'rpc/prefer-using-mock-rpc': 'error',
    },
  },
  {
    // Worker, process and extension entry files, for example `explorerWorkerMain.ts` or `extensionMain.ts`.
    files: ['**/*Main.{js,mjs,ts,mts}'],
    plugins: {
      rpc: plugin,
    },
    rules: {
      'rpc/no-top-level-await-in-entry': 'error',
    },
  },
  {
    // Not in tests: unit and e2e tests run their steps one after another on purpose.
    files: ['**/*.{js,mjs,cjs,ts,mts,cts}'],
    ignores: ['**/*.test.{js,mjs,cjs,ts,mts,cts}', '**/test/**', '**/*e2e*/**'],
    plugins: {
      rpc: plugin,
    },
    rules: {
      'rpc/no-invoke-in-loop': 'error',
    },
  },
]

export default recommended

// General-purpose rules that are not specific to RPC. They have their own `best-practices` namespace and ship in this package.
const bestPracticesPlugin = {
  configs: {},
  meta: {
    name: 'best-practices',
    version: '0.0.1',
  },
  rules: {
    'no-duplicate-const-enum-values': noDuplicateConstEnumValues,
    'no-index-truthiness': noIndexTruthiness,
    'no-unexplained-empty-catch': noUnexplainedEmptyCatch,
  },
}

// Registers the namespace, so that its rules can be configured. Rules that are only part of the strict config are not enabled.
export const recommendedBestPractices: Linter.Config[] = [
  {
    files: ['**/*.{js,mjs,cjs,ts,mts,cts}'],
    plugins: {
      'best-practices': bestPracticesPlugin,
    },
    rules: {
      'best-practices/no-duplicate-const-enum-values': 'error',
      'best-practices/no-index-truthiness': 'error',
    },
  },
]

export const recommendedBestPracticesStrict: Linter.Config[] = [
  ...recommendedBestPractices,
  {
    files: ['**/*.{js,mjs,cjs,ts,mts,cts}'],
    rules: {
      'best-practices/no-unexplained-empty-catch': 'error',
    },
  },
]
