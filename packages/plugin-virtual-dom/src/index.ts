import type { Linter } from 'eslint'
import json from '@eslint/json'
import * as accessibleControlName from './rules/accessible-control-name.ts'
import * as clickableDivNeedsRole from './rules/clickable-div-needs-role.ts'
import * as hoistClassNames from './rules/hoist-class-names.ts'
import * as hoistStaticNodes from './rules/hoist-static-nodes.ts'
import * as noAnyState from './rules/no-any-state.ts'
import * as noAutofocus from './rules/no-autofocus.ts'
import * as noConditionalAriaAttribute from './rules/no-conditional-aria-attribute.ts'
import * as noConditionalSpread from './rules/no-conditional-spread.ts'
import * as noDiscardedStateResult from './rules/no-discarded-state-result.ts'
import * as noElementHelper from './rules/no-element-helper.ts'
import * as noEmptyAria from './rules/no-empty-aria.ts'
import * as noEmptyClassName from './rules/no-empty-class-name.ts'
import * as noHardcodedUiStrings from './rules/no-hardcoded-ui-strings.ts'
import * as noInlineEventHandlers from './rules/no-inline-event-handlers.ts'
import * as noInlineStyle from './rules/no-inline-style.ts'
import * as noNondeterministicRender from './rules/no-nondeterministic-render.ts'
import * as noNullishAttributeValues from './rules/no-nullish-attribute-values.ts'
import * as noObjectAttributeValues from './rules/no-object-attribute-values.ts'
import * as noPositiveTabIndex from './rules/no-positive-tab-index.ts'
import * as noRawTextChildren from './rules/no-raw-text-children.ts'
import * as noRestrictedDependencies from './rules/no-restricted-dependencies.ts'
import * as noSharedEventListenerHandlers from './rules/no-shared-event-listener-handlers.ts'
import * as noStaleRender2Diff from './rules/no-stale-render2-diff.ts'
import * as noStaleStateAfterAwait from './rules/no-stale-state-after-await.ts'
import * as noStateMutation from './rules/no-state-mutation.ts'
import * as noTextHelper from './rules/no-text-helper.ts'
import * as noTreeHelper from './rules/no-tree-helper.ts'
import * as noUnclearedModuleState from './rules/no-uncleared-module-state.ts'
import * as noUnclearedTimer from './rules/no-uncleared-timer.ts'
import * as noUnescapedUidInClassName from './rules/no-unescaped-uid-in-class-name.ts'
import * as noUnremovedListener from './rules/no-unremoved-listener.ts'
import * as preferClassNameConstants from './rules/prefer-class-name-constants.ts'
import * as preferConstants from './rules/prefer-constants.ts'
import * as preferLayoutDestructuring from './rules/prefer-layout-destructuring.ts'
import * as preferLazyDateTimeFormat from './rules/prefer-lazy-date-time-format.ts'
import * as preferMergeClassNames from './rules/prefer-merge-class-names.ts'
import * as preferStateDestructuring from './rules/prefer-state-destructuring.ts'
import * as preferUrlCanParse from './rules/prefer-url-can-parse.ts'
import * as requireEventListenerOptions from './rules/require-event-listener-options.ts'
import * as requireImageAlt from './rules/require-image-alt.ts'
import * as requireRegisteredEventListener from './rules/require-registered-event-listener.ts'
import * as requireUidGuardInDeferredCallback from './rules/require-uid-guard-in-deferred-callback.ts'
import * as secureLinks from './rules/secure-links.ts'
import * as statesImportMatchesModule from './rules/states-import-matches-module.ts'
import * as validAriaProperties from './rules/valid-aria-properties.ts'
import * as validAriaValues from './rules/valid-aria-values.ts'
import * as validChildCount from './rules/valid-child-count.ts'
import * as validEventListenerCommand from './rules/valid-event-listener-command.ts'
import * as validEventProperties from './rules/valid-event-properties.ts'
import * as validKeybindingCommand from './rules/valid-keybinding-command.ts'
import * as validNodeShape from './rules/valid-node-shape.ts'

const plugin = {
  configs: {},
  meta: {
    name: 'virtual-dom',
    version: '0.0.1',
  },
  rules: {
    'accessible-control-name': accessibleControlName,
    'clickable-div-needs-role': clickableDivNeedsRole,
    'hoist-class-names': hoistClassNames,
    'hoist-static-nodes': hoistStaticNodes,
    'no-any-state': noAnyState,
    'no-autofocus': noAutofocus,
    'no-conditional-aria-attribute': noConditionalAriaAttribute,
    'no-conditional-spread': noConditionalSpread,
    'no-discarded-state-result': noDiscardedStateResult,
    'no-element-helper': noElementHelper,
    'no-empty-aria': noEmptyAria,
    'no-empty-class-name': noEmptyClassName,
    'no-hardcoded-ui-strings': noHardcodedUiStrings,
    'no-inline-event-handlers': noInlineEventHandlers,
    'no-inline-style': noInlineStyle,
    'no-nondeterministic-render': noNondeterministicRender,
    'no-nullish-attribute-values': noNullishAttributeValues,
    'no-object-attribute-values': noObjectAttributeValues,
    'no-positive-tab-index': noPositiveTabIndex,
    'no-raw-text-children': noRawTextChildren,
    'no-restricted-dependencies': noRestrictedDependencies,
    'no-shared-event-listener-handlers': noSharedEventListenerHandlers,
    'no-stale-render2-diff': noStaleRender2Diff,
    'no-stale-state-after-await': noStaleStateAfterAwait,
    'no-state-mutation': noStateMutation,
    'no-text-helper': noTextHelper,
    'no-tree-helper': noTreeHelper,
    'no-uncleared-module-state': noUnclearedModuleState,
    'no-uncleared-timer': noUnclearedTimer,
    'no-unescaped-uid-in-class-name': noUnescapedUidInClassName,
    'no-unremoved-listener': noUnremovedListener,
    'prefer-class-name-constants': preferClassNameConstants,
    'prefer-constants': preferConstants,
    'prefer-layout-destructuring': preferLayoutDestructuring,
    'prefer-lazy-date-time-format': preferLazyDateTimeFormat,
    'prefer-merge-class-names': preferMergeClassNames,
    'prefer-state-destructuring': preferStateDestructuring,
    'prefer-url-can-parse': preferUrlCanParse,
    'require-event-listener-options': requireEventListenerOptions,
    'require-image-alt': requireImageAlt,
    'require-registered-event-listener': requireRegisteredEventListener,
    'require-uid-guard-in-deferred-callback': requireUidGuardInDeferredCallback,
    'secure-links': secureLinks,
    'states-import-matches-module': statesImportMatchesModule,
    'valid-aria-properties': validAriaProperties,
    'valid-aria-values': validAriaValues,
    'valid-child-count': validChildCount,
    'valid-event-listener-command': validEventListenerCommand,
    'valid-event-properties': validEventProperties,
    'valid-keybinding-command': validKeybindingCommand,
    'valid-node-shape': validNodeShape,
  },
}

export const recommendedDependencies: Linter.Config[] = [
  {
    files: ['**/package.json'],
    language: 'json/json',
    plugins: {
      json,
      'virtual-dom': plugin,
    },
    rules: {
      'virtual-dom/no-restricted-dependencies': 'error',
    },
  },
]

const recommended: Linter.Config[] = [
  ...recommendedDependencies,
  {
    files: ['**/*.{js,mjs,cjs,ts,mts,cts}'],
    plugins: {
      'virtual-dom': plugin,
    },
    rules: {
      'virtual-dom/clickable-div-needs-role': 'error',
      'virtual-dom/hoist-class-names': 'error',
      'virtual-dom/hoist-static-nodes': 'error',
      'virtual-dom/no-autofocus': 'error',
      'virtual-dom/no-conditional-aria-attribute': 'error',
      'virtual-dom/no-conditional-spread': 'error',
      'virtual-dom/no-discarded-state-result': 'error',
      'virtual-dom/no-element-helper': 'error',
      'virtual-dom/no-empty-aria': 'error',
      'virtual-dom/no-empty-class-name': 'error',
      'virtual-dom/no-hardcoded-ui-strings': 'error',
      'virtual-dom/no-inline-event-handlers': 'error',
      'virtual-dom/no-inline-style': 'error',
      'virtual-dom/no-nondeterministic-render': 'error',
      'virtual-dom/no-object-attribute-values': 'error',
      'virtual-dom/no-raw-text-children': 'error',
      'virtual-dom/no-shared-event-listener-handlers': 'error',
      'virtual-dom/no-stale-render2-diff': 'error',
      'virtual-dom/no-stale-state-after-await': 'error',
      'virtual-dom/no-state-mutation': 'error',
      'virtual-dom/no-text-helper': 'error',
      'virtual-dom/no-tree-helper': 'error',
      'virtual-dom/no-uncleared-module-state': 'error',
      'virtual-dom/no-uncleared-timer': 'error',
      'virtual-dom/no-unescaped-uid-in-class-name': 'error',
      'virtual-dom/prefer-constants': 'error',
      'virtual-dom/prefer-layout-destructuring': 'error',
      'virtual-dom/prefer-lazy-date-time-format': 'error',
      'virtual-dom/prefer-merge-class-names': 'error',
      'virtual-dom/prefer-state-destructuring': 'error',
      'virtual-dom/prefer-url-can-parse': 'error',
      'virtual-dom/require-event-listener-options': 'error',
      'virtual-dom/require-registered-event-listener': 'error',
      'virtual-dom/require-uid-guard-in-deferred-callback': 'error',
      'virtual-dom/secure-links': 'error',
      'virtual-dom/states-import-matches-module': 'error',
      'virtual-dom/valid-child-count': 'error',
      'virtual-dom/valid-event-listener-command': 'error',
      'virtual-dom/valid-keybinding-command': 'error',
    },
  },
  {
    files: ['**/test/**/*.{js,mjs,cjs,ts,mts,cts}', '**/tests/**/*.{js,mjs,cjs,ts,mts,cts}', '**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts}'],
    rules: {
      'virtual-dom/hoist-class-names': 'off',
      'virtual-dom/hoist-static-nodes': 'off',
      'virtual-dom/no-discarded-state-result': 'off',
      'virtual-dom/no-hardcoded-ui-strings': 'off',
      'virtual-dom/no-nondeterministic-render': 'off',
      'virtual-dom/prefer-merge-class-names': 'off',
    },
  },
]

export const strict: Linter.Config[] = [
  ...recommended,
  {
    files: ['**/*.{js,mjs,cjs,ts,mts,cts}'],
    rules: {
      'virtual-dom/accessible-control-name': 'error',
      'virtual-dom/no-any-state': 'error',
      'virtual-dom/no-nullish-attribute-values': 'error',
      'virtual-dom/no-positive-tab-index': 'error',
      'virtual-dom/no-unremoved-listener': 'error',
      'virtual-dom/prefer-class-name-constants': 'error',
      'virtual-dom/require-image-alt': 'error',
      'virtual-dom/valid-aria-properties': 'error',
      'virtual-dom/valid-aria-values': 'error',
      'virtual-dom/valid-event-properties': 'error',
      'virtual-dom/valid-node-shape': 'error',
    },
  },
  {
    files: ['**/test/**/*.{js,mjs,cjs,ts,mts,cts}', '**/tests/**/*.{js,mjs,cjs,ts,mts,cts}', '**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts}'],
    rules: {
      'virtual-dom/no-any-state': 'off',
      'virtual-dom/prefer-class-name-constants': 'off',
    },
  },
]

export default recommended
