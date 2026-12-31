import type { Linter } from 'eslint'
import * as noDirectClick from './rules/no-direct-click.ts'
import * as noDisableMemoryClipBoardInFinally from './rules/no-disable-memory-clipboard-in-finally.ts'
import * as noFirstLast from './rules/no-first-last.ts'
import * as noHardcodedWorkspaceUri from './rules/no-hardcoded-workspace-uri.ts'
import * as noImports from './rules/no-imports.ts'
import * as noInlineImportMetaResolveInOpenUri from './rules/no-inline-import-meta-resolve-in-open-uri.ts'
import * as noInlineLocatorInExpect from './rules/no-inline-locator-in-expect.ts'
import * as noInlineNthInExpect from './rules/no-inline-nth-in-expect.ts'
import * as noLazyNthVariableName from './rules/no-lazy-nth-variable-name.ts'
import * as noManualRetry from './rules/no-manual-retry.ts'
import * as noMenuItemClick from './rules/no-menu-item-click.ts'
import * as noNondeterministicValues from './rules/no-nondeterministic-values.ts'
import * as noNthCssPseudo from './rules/no-nth-css-pseudo.ts'
import * as noRealTimers from './rules/no-real-timers.ts'
import * as noSkipZero from './rules/no-skip-zero.ts'
import * as noSleepCommand from './rules/no-sleep-command.ts'
import * as noTextSelector from './rules/no-text-selector.ts'
import * as noTimeouts from './rules/no-timeouts.ts'
import * as preferDirectApiDestructuring from './rules/prefer-direct-api-destructuring.ts'
import * as preferExecuteExtensionCommand from './rules/prefer-execute-extension-command.ts'
import * as preferFileSystemSetFiles from './rules/prefer-filesystem-set-files.ts'
import * as preferImportMetaResolve from './rules/prefer-import-meta-resolve.ts'
import * as preferQuickPickSelectCurrentIndex from './rules/prefer-quickpick-select-current-index.ts'
import * as preferSettingsUpdate from './rules/prefer-settings-update.ts'
import * as preferShouldHaveHelper from './rules/prefer-should-have-helper.ts'
import * as preferToBeHidden from './rules/prefer-to-be-hidden.ts'
import * as preferTypedApi from './rules/prefer-typed-api.ts'
import * as preferWorkspaceSetUri from './rules/prefer-workspace-set-uri.ts'
import * as requireAssertionAfterLastAction from './rules/require-assertion-after-last-action.ts'
import * as requireAssertion from './rules/require-assertion.ts'
import * as requireAwaitUsingExtension from './rules/require-await-using-extension.ts'
import * as requireAwait from './rules/require-await.ts'
import * as requireAwaitedOpfsCleanup from './rules/require-awaited-opfs-cleanup.ts'
import * as requireCountBeforeNthInteraction from './rules/require-count-before-nth-interaction.ts'
import * as requireNameMatchesFilename from './rules/require-name-matches-filename.ts'
import * as requireSetupBeforeOpen from './rules/require-setup-before-open.ts'
import * as requireSkipReason from './rules/require-skip-reason.ts'
import * as requireStateIsolation from './rules/require-state-isolation.ts'

const plugin = {
  configs: {},
  meta: {
    name: 'e2e',
    version: '0.0.1',
  },
  rules: {
    'no-direct-click': noDirectClick,
    'no-disable-memory-clipboard-in-finally': noDisableMemoryClipBoardInFinally,
    'no-first-last': noFirstLast,
    'no-hardcoded-workspace-uri': noHardcodedWorkspaceUri,
    'no-imports': noImports,
    'no-inline-import-meta-resolve-in-open-uri': noInlineImportMetaResolveInOpenUri,
    'no-inline-locator-in-expect': noInlineLocatorInExpect,
    'no-inline-nth-in-expect': noInlineNthInExpect,
    'no-lazy-nth-variable-name': noLazyNthVariableName,
    'no-manual-retry': noManualRetry,
    'no-menu-item-click': noMenuItemClick,
    'no-nondeterministic-values': noNondeterministicValues,
    'no-nth-css-pseudo': noNthCssPseudo,
    'no-skip-zero': noSkipZero,
    'no-sleep-command': noSleepCommand,
    'no-text-selector': noTextSelector,
    'no-timeouts': noTimeouts,
    'prefer-direct-api-destructuring': preferDirectApiDestructuring,
    'prefer-execute-extension-command': preferExecuteExtensionCommand,
    'prefer-filesystem-set-files': preferFileSystemSetFiles,
    'prefer-import-meta-resolve': preferImportMetaResolve,
    'prefer-quickpick-select-current-index': preferQuickPickSelectCurrentIndex,
    'prefer-settings-update': preferSettingsUpdate,
    'prefer-should-have-helper': preferShouldHaveHelper,
    'prefer-to-be-hidden': preferToBeHidden,
    'prefer-typed-api': preferTypedApi,
    'prefer-workspace-set-uri': preferWorkspaceSetUri,
    'require-assertion': requireAssertion,
    'require-assertion-after-last-action': requireAssertionAfterLastAction,
    'require-await': requireAwait,
    'require-await-using-extension': requireAwaitUsingExtension,
    'require-awaited-opfs-cleanup': requireAwaitedOpfsCleanup,
    'require-count-before-nth-interaction': requireCountBeforeNthInteraction,
    'require-name-matches-filename': requireNameMatchesFilename,
    'require-setup-before-open': requireSetupBeforeOpen,
    'require-skip-reason': requireSkipReason,
  },
}

const recommended: Linter.Config[] = [
  {
    files: ['**/e2e/**/*.ts'],
    plugins: {
      e2e: plugin,
    },
    rules: {
      'e2e/no-direct-click': 'error',
      'e2e/no-disable-memory-clipboard-in-finally': 'error',
      'e2e/no-first-last': 'error',
      'e2e/no-hardcoded-workspace-uri': 'error',
      'e2e/no-imports': 'error',
      'e2e/no-inline-import-meta-resolve-in-open-uri': 'error',
      'e2e/no-inline-locator-in-expect': 'error',
      'e2e/no-inline-nth-in-expect': 'error',
      'e2e/no-lazy-nth-variable-name': 'error',
      'e2e/no-manual-retry': 'error',
      'e2e/no-menu-item-click': 'error',
      'e2e/no-nondeterministic-values': 'error',
      'e2e/no-nth-css-pseudo': 'error',
      'e2e/no-skip-zero': 'error',
      'e2e/no-sleep-command': 'error',
      'e2e/no-text-selector': 'error',
      'e2e/no-timeouts': 'error',
      'e2e/prefer-direct-api-destructuring': 'error',
      'e2e/prefer-execute-extension-command': 'error',
      'e2e/prefer-filesystem-set-files': 'error',
      'e2e/prefer-import-meta-resolve': 'error',
      'e2e/prefer-quickpick-select-current-index': 'error',
      'e2e/prefer-settings-update': 'error',
      'e2e/prefer-should-have-helper': 'error',
      'e2e/prefer-to-be-hidden': 'error',
      'e2e/prefer-typed-api': 'error',
      'e2e/prefer-workspace-set-uri': 'error',
      'e2e/require-assertion': 'error',
      'e2e/require-assertion-after-last-action': 'error',
      'e2e/require-await': 'error',
      'e2e/require-await-using-extension': 'error',
      'e2e/require-awaited-opfs-cleanup': 'error',
      'e2e/require-count-before-nth-interaction': 'error',
      'e2e/require-name-matches-filename': 'error',
      'e2e/require-setup-before-open': 'error',
      'e2e/require-skip-reason': 'error',
    },
  },
]

export default recommended

const unitTestPlugin = {
  configs: {},
  meta: {
    name: 'unit-test',
    version: '0.0.1',
  },
  rules: {
    'no-real-timers': noRealTimers,
    'require-state-isolation': requireStateIsolation,
  },
}

export const recommendedUnitTest: Linter.Config[] = [
  {
    files: ['**/*.test.ts'],
    plugins: {
      'unit-test': unitTestPlugin,
    },
    rules: {
      'unit-test/no-real-timers': 'error',
      'unit-test/require-state-isolation': 'error',
    },
  },
]
