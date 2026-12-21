import eslint from '@eslint/js'
import markdown from '@eslint/markdown'
import cspellPlugin from '@cspell/eslint-plugin'
import pluginJest from 'eslint-plugin-jest'
import nodePlugin from 'eslint-plugin-n'
import packageJson from 'eslint-plugin-package-json'
import perfectionist from 'eslint-plugin-perfectionist'
import sonarjs from 'eslint-plugin-sonarjs'
import eslintPluginUnicorn from 'eslint-plugin-unicorn'
import eslintPluginYml from 'eslint-plugin-yml'
import tseslint from 'typescript-eslint'
import e18e from '@e18e/eslint-plugin'

// @ts-ignore
const eslintConfigUri = '../plugin-eslint-config/src/index.ts'
const eslintConfigPlugin = await import(eslintConfigUri)

// @ts-ignore
const tsconfigUri = '../plugin-tsconfig/src/index.ts'
const tsconfigPlugin = await import(tsconfigUri)

// @ts-ignore
const actionsUri = '../plugin-github-actions/src/index.ts'
const actionsPlugin = await import(actionsUri)

// @ts-ignore
const nvmrcUri = '../plugin-nvmrc/src/index.ts'
const nvmrcPlugin = await import(nvmrcUri)

// @ts-ignore
const regexUri = '../plugin-regex/src/index.ts'
const regexPlugin = await import(regexUri)

// @ts-ignore
const virtualDomUri = '../plugin-virtual-dom/src/index.ts'
const virtualDomPlugin = await import(virtualDomUri)

// @ts-ignore
const e2eUri = '../plugin-e2e/src/index.ts'
const e2ePlugin = await import(e2eUri)

// @ts-ignore
const devcontainerUri = '../plugin-devcontainer/src/index.ts'
const devcontainerPlugin = await import(devcontainerUri)

// @ts-ignore
const rpcUri = '../plugin-rpc/src/index.ts'
const rpcPlugin = await import(rpcUri)

// @ts-ignore
const extensionUri = '../plugin-extension-json/src/index.ts'
const extensionPlugin = await import(extensionUri)

const root = process.cwd()

/**
 * @type {any}
 */
const defaultConfig = tseslint.config(
  {
    // An eslint-disable comment that no longer suppresses anything hides the next real problem on that line.
    // ESLint only warns about these by default, which does not fail `eslint .`; `eslint --fix` removes them.
    linterOptions: {
      reportUnusedDisableDirectives: 'error',
    },
  },
  {
    files: ['**/*.ts'],
    plugins: {
      '@cspell': cspellPlugin,
      perfectionist,
    },
    rules: {
      '@cspell/spellchecker': [
        'error',
        {
          cspell: {
            words: [
              'Activedescendant',
              'ignoreawait',
              'unawaited',
              'appname',
              'asar',
              'testdir',
              'iselectron',
              'quickpick',
              'quasis',
              'Backquote',
              'checkmark',
              'openrouter',
              'codellama',
              'Wacher',
              'commitish',
              'computedlanguage',
              'uncollapse',
              'confirmdelete',
              'confirmdelete',
              'ABNT',
              'confirmpaste',
              'confirmpaste',
              'barfoobar',
              'Iconreplace',
              'Poiner',
              'barfoo',
              'buildx',
              'offscreencanvas',
              'ylet',
              'Consolas',
              'nghi',
              'dont',
              'Formmatting',
              'contentinfo',
              'dbaeumer',
              'deepseek',
              'detailview',
              'Dirents',
              'doubleclick',
              'editingselectionend',
              'editingselectionstart',
              'EDITMSG',
              'EEXISTS',
              'executeprepare',
              'executeresolve',
              'façade',
              'filecopy',
              'filemap',
              'Fira',
              'Firstindex',
              'Fmain',
              'Fmigration',
              'Français',
              'Ftest',
              'füße',
              'hardlink',
              'haspopup',
              'hrefs',
              'huggingface',
              'Icontest',
              'indexeddb',
              'Itemcommand',
              'KHTML',
              'lazyload',
              'ltrim',
              'lvce',
              'mcpservers',
              'menuitemcheckbox',
              'mixéd',
              'mixtral',
              'mockrpc',
              'monomorph',
              'mostpopular',
              'Müller',
              'multiselection',
              'mycopy',
              'myproject',
              'navigations',
              'worktree',
              'newfolder',
              'newshared',
              'Niño',
              'nonexistentmodel',
              'noopener',
              'noreferrer',
              'opfs',
              'Overtype',
              'subworker',
              'objecturl',
              'pointercapture',
              'posinset',
              'recentlypublished',
              'remotesome',
              'Resizer',
              'résumé',
              'roledescription',
              'rowindex',
              'rtrim',
              'sampl',
              'sonarjs',
              'Macosversion',
              'libcheck',
              'scrolltotop',
              'seens',
              'setsize',
              'sideeffects',
              'softprops',
              'unhandle',
              'sortsize',
              'tàste',
              'testfolder',
              'testuser',
              'Timersunknown',
              'togglefullscreen',
              'typesafe',
              'autocannon',
              'Uids',
              'IFJFQURNRQ',
              'whsec',
              'newpassword',
              'newuser',
              'newuser',
              'cookiepassword',
              'cookieuser',
              'defaultname',
              'defaultname',
              'defaultname',
              'nopassword',
              'undostack',
              'unmaximize',
              'resourceurls',
              'recalc',
              'labelledby',
              'Titlebar',
              'unspaced',
              'transferrables',
              'viewlets',
              'screenreaders',
              'contenteditable',
              'describedby',
              'Credentialless',
              'Resizers',
              'viewmodel',
              'stash',
              'unstash',
              'Viewletkey',
              'Visiblelines',
              'Whenexpression',
              'katex',
              'workspaceunsupported',
              'workspaceuri',
              'Previou',
              'helo',
              'existings',
              'hereweare',
              'hellopasted',
              'maxline',
              'necessrily',
              'oldreplacement',
              'tsjs',
              'Oneresult',
              'occurrance',
              'pathparts',
              'renable',
              'TOOD',
              'webutils',
              'writeblob',
              'xclip',
              'Xsel',
              'δοκιμή',
              'φάκελος',
              'αρχείο',
              'документ',
              'документы',
              'Русский',
              'файл',
              'קובץ',
              'תיקייה',
              'עברית',
              'مستندات',
              'ملاحظات',
              'العربية',
              'ल्डर',
            ],
          },
        },
      ],
      'perfectionist/sort-imports': [
        'error',
        {
          type: 'natural',
          order: 'asc',
          newlinesBetween: 0,
        },
      ],
      'perfectionist/sort-interfaces': [
        'error',
        {
          type: 'alphabetical',
          order: 'asc',
        },
      ],
      'perfectionist/sort-switch-case': [
        'error',
        {
          type: 'alphabetical',
          order: 'asc',
        },
      ],
      'perfectionist/sort-objects': [
        'error',
        {
          type: 'alphabetical',
          order: 'asc',
        },
      ],
    },
  },
  {
    files: ['**/*.ts'],
    extends: [
      eslint.configs.recommended,
      ...tseslint.configs.recommendedTypeChecked,
      {
        languageOptions: {
          parserOptions: {
            projectService: true,
            tsconfigRootDir: root,
          },
        },
      },
    ],
  },
  {
    files: ['**/*.ts'],
    ...sonarjs.configs.recommended,
  },
  {
    files: ['**/*.ts'],
    rules: {
      '@typescript-eslint/consistent-type-exports': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/explicit-function-return-type': 'error',
      '@typescript-eslint/no-import-type-side-effects': 'error',
      '@typescript-eslint/prefer-readonly-parameter-types': [
        'error',
        {
          allow: [
            { from: 'lib', name: 'Blob' },
            { from: 'lib', name: 'Buffer' },
            { from: 'lib', name: 'CacheQueryOptions' },
            { from: 'lib', name: 'Error' },
            { from: 'lib', name: 'File' },
            { from: 'lib', name: 'FileList' },
            { from: 'lib', name: 'FileSystemDirectoryHandle' },
            { from: 'lib', name: 'FileSystemFileHandle' },
            { from: 'lib', name: 'FileSystemHandle' },
            { from: 'lib', name: 'MessagePort' },
            { from: 'lib', name: 'Readable' },
            { from: 'lib', name: 'RegExp' },
            { from: 'lib', name: 'RequestInfo' },
            { from: 'lib', name: 'Response' },
            { from: 'lib', name: 'Socket' },
            { from: 'lib', name: 'Uint32Array' },
            { from: 'lib', name: 'Uint8Array' },
            { from: 'lib', name: 'URL' },
            { from: 'package', name: 'MessagePortMain', package: 'electron' },
            { from: 'package', name: 'Socket', package: 'node:net' },
            { from: 'package', name: 'Dirent', package: 'node:fs' },
          ],
        },
      ],

      'no-console': ['error', { allow: ['warn', 'error'] }],
      'prefer-destructuring': ['error', { object: true, array: false }],
      '@typescript-eslint/no-deprecated': 'error',
      // Returning a promise without await inside try skips the catch/finally handling when it rejects.
      '@typescript-eslint/return-await': ['error', 'in-try-catch'],
      '@typescript-eslint/switch-exhaustiveness-check': [
        'error',
        {
          considerDefaultExhaustiveForUnions: true,
          requireDefaultForNonUnion: false,
        },
      ],
      '@typescript-eslint/ban-ts-comment': [
        'error',
        {
          'ts-check': false,
          'ts-expect-error': 'allow-with-description',
          'ts-ignore': true,
          'ts-nocheck': true,
        },
      ],
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unnecessary-condition': ['error', { allowConstantLoopConditions: 'only-allowed-literals' }],

      // off
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
      'no-case-declarations': 'off',
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/restrict-template-expressions': 'off',
      '@typescript-eslint/require-await': 'off',
      '@typescript-eslint/no-unused-vars': 'off', // handled by typescript
      'unicorn/no-nested-ternary': 'off',
    },
  },
  {
    files: ['packages/*/src/rules/**/*.ts'],
    rules: {
      '@typescript-eslint/prefer-readonly-parameter-types': 'off',
      'sonarjs/cognitive-complexity': 'off',
    },
  },
  {
    files: ['**/*.ts'],
    rules: {
      'sonarjs/no-exclusive-tests': 'off',
      'sonarjs/no-unused-vars': 'off',
      'sonarjs/no-skipped-tests': 'off',
      'sonarjs/todo-tag': 'off',
      'sonarjs/pseudo-random': 'off',
      'sonarjs/no-invariant-returns': 'off',
      'sonarjs/no-small-switch': 'off',
      'sonarjs/no-all-duplicated-branches': 'off',
      'sonarjs/no-globals-shadowing': 'off',
      'sonarjs/slow-regex': 'off',
      'sonarjs/prefer-regexp-exec': 'off',
      'sonarjs/no-clear-text-protocols': 'off',
      'sonarjs/no-useless-catch': 'off',
      'sonarjs/publicly-writable-directories': 'off',
      'sonarjs/file-permissions': 'off',
      'sonarjs/deprecation': 'off',
      'preserve-caught-error': 'off',
    },
  },
  {
    files: ['**/*.test.ts'],
    extends: [pluginJest.configs['flat/recommended']],
    settings: {
      jest: {
        version: 30,
      },
    },
    rules: {
      'unicorn/consistent-function-scoping': 'off',
      '@typescript-eslint/only-throw-error': 'off',
      'unicorn/no-global-object-property-assignment': 'off',
      '@typescript-eslint/prefer-promise-reject-errors': 'off',
      // toEqual ignores undefined properties, array sparseness and object types, so a wrong result can still pass.
      'jest/prefer-strict-equal': 'error',
      // A bare toThrow() also passes when the code throws for an unrelated reason.
      'jest/require-to-throw-message': 'error',
      'jest/no-restricted-jest-methods': [
        'error',
        {
          advanceTimersByTime: `Don't use timers`,
          unstable_mockModule: "Don't use module mocks",
          mock: "Don't use mocks",
        },
      ],
      'no-restricted-syntax': [
        'error',

        {
          selector: "CallExpression[callee.type='MemberExpression'][callee.object.name='Promise'][callee.property.name='resolve']",
          message: 'Dont use Promise resolve.',
        },
      ],
      '@typescript-eslint/unbound-method': 'off',
    },
  },
  {
    files: ['**/*.yml'],
    extends: [eslintPluginYml.configs['flat/recommended']],
  },
  {
    files: ['**/package.json'],
    extends: [packageJson.configs.recommended],
  },
  {
    files: ['**/package.json'],
    rules: {
      'package-json/require-description': 'off',
    },
  },
  {
    files: ['**/*.ts'],
    ...eslintPluginUnicorn.configs.recommended,
  },
  {
    files: ['**/*.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "CallExpression[callee.type='MemberExpression'][callee.object.name='Reflect'][callee.property.name='get']",
          message: "Don't use Reflect.get.",
        },
        {
          selector: "CallExpression[callee.type='MemberExpression'][callee.object.name='Reflect'][callee.property.name='deleteProperty']",
          message: "Don't use Reflect.deleteProperty.",
        },
        {
          selector: "NewExpression[callee.name='Proxy']",
          message: "Don't use Proxy.",
        },
      ],
      'unicorn/no-non-function-verb-prefix': 'off',
      'unicorn/filename-case': 'off',
      'unicorn/prefer-event-target': 'off',
      'unicorn/no-null': 'off',
      'unicorn/prevent-abbreviations': 'off',
      'unicorn/name-replacements': 'off',
      'unicorn/import-style': 'off',
      'unicorn/no-useless-undefined': 'off',
      'unicorn/no-computed-property-existence-check': 'off',
      'unicorn/switch-case-braces': 'off',
      'unicorn/prefer-add-event-listener': 'off',
      'unicorn/prefer-set-has': 'off',
      'unicorn/consistent-compound-words': 'off',
      'unicorn/consistent-json-file-read': 'off',
      'unicorn/prefer-node-protocol': 'off',
      'unicorn/prefer-ternary': 'off',
      'unicorn/new-for-builtins': 'off',
      'unicorn/prefer-at': 'off',
      'unicorn/prefer-math-trunc': 'off',
      'unicorn/no-array-push-push': 'off',
      'unicorn/no-array-callback-reference': 'off',
      'unicorn/no-for-loop': 'off',
      'unicorn/number-literal-case': 'off',
      'unicorn/prefer-string-raw': 'off',
      'unicorn/prefer-single-call': 'off',
      'unicorn/no-nested-ternary': 'off',
      'unicorn/prefer-short-arrow-method': 'off',
      'unicorn/consistent-boolean-name': 'off',
      'unicorn/no-nonstandard-builtin-properties': 'off',
      // Also report in-place sort()/reverse() statements: they silently mutate arrays shared with (immutable) state.
      'unicorn/no-array-reverse': ['error', { allowExpressionStatement: false }],
      'unicorn/no-array-sort': ['error', { allowExpressionStatement: false }],
    },
  },
  {
    files: ['packages/*/src/rules/**/*.ts'],
    rules: {
      'unicorn/prefer-early-return': 'off',
    },
  },
  {
    rules: {
      'package-json/require-author': 'off',
      'package-json/require-exports': 'off',
      'package-json/require-files': 'off',
      'package-json/require-sideEffects': 'off',
      'package-json/require-attribution': 'off',
      'package-json/require-repository': 'off',
    },
  },
  {
    ignores: [
      'dist',
      '.tmp',
      '**/build/**',
      '**/coverage/**',
      '**/server/**',
      '**/dist2/**',
      '**/dist/**',
      '**/memory/**',
      '**/fixtures/**',
      '**/test-integration/**',
      '**/test-integration-util/**',
      '**test/cases/**',
      'scripts',
      'rollup.config.js',
    ],
  },
  {
    files: ['**/*Main.ts'],
    rules: {
      '@typescript-eslint/no-floating-promises': 'off',
    },
  },
  {
    // Same files as `rpc/no-top-level-await-in-entry`: entry files start through an async `main()` call instead of top-level await.
    files: ['**/*Main.{js,mjs,ts,mts}'],
    rules: {
      'unicorn/prefer-top-level-await': 'off',
    },
  },
  ...markdown.configs.recommended,
  // @ts-ignore
  e18e.configs.recommended,
  {
    rules: {
      'e18e/prefer-static-regex': 'off',
      'e18e/ban-dependencies': 'off',
    },
  },
  {
    // Imported packages must be declared in a package.json of the project (in npm workspaces, any workspace
    // package or the root counts), instead of only being installed as a transitive dependency.
    files: ['**/*.{js,mjs,cjs,ts,mts,cts}'],
    plugins: {
      n: nodePlugin,
    },
    rules: {
      'n/no-extraneous-import': 'error',
    },
  },
  ...virtualDomPlugin.recommendedDependencies,
  ...e2ePlugin.default,
  ...e2ePlugin.recommendedUnitTest,
  ...devcontainerPlugin.default,
  ...extensionPlugin.recommendedExtensionJson,
  ...extensionPlugin.default,
  ...rpcPlugin.default,
  ...rpcPlugin.recommendedBestPractices,
  ...regexPlugin.recommendedTokenizer,
  ...eslintConfigPlugin.default,
)

/**
 * @type {any}
 */
export const recommendedNode = [
  {
    files: ['**/*.ts'],
    ...nodePlugin.configs['flat/recommended'],
  },
  {
    files: ['**/*.ts'],
    rules: {
      'n/prefer-node-protocol': 'error',
      'n/no-unpublished-import': 'off', // TODO enable this for some node packages, which don't bundle dependencies
    },
  },
]

export const recommendedTsconfig = [...tsconfigPlugin.default]

export const recommendedActions = [...actionsPlugin.default]

export const recommendedNvmrc = [...nvmrcPlugin.default]

export const recommendedRegex = [...regexPlugin.default]

export const recommendedTokenizer = [...regexPlugin.recommendedTokenizer]

export const recommendedVirtualDom = [...virtualDomPlugin.default]

export const recommendedVirtualDomStrict = [...virtualDomPlugin.strict]

export const recommendedE2e = [...e2ePlugin.default]

export const recommendedUnitTest = [...e2ePlugin.recommendedUnitTest]

export const recommendedDevcontainer = [...devcontainerPlugin.default]

export const recommendedExtension = [...extensionPlugin.default]

export const recommendedExtensionJson = [...extensionPlugin.recommendedExtensionJson]

export const recommendedRpc = [...rpcPlugin.default]

export const recommendedBestPractices = [...rpcPlugin.recommendedBestPractices]

export const recommendedBestPracticesStrict = [...rpcPlugin.recommendedBestPracticesStrict]

export const recommendedEslintConfig = [...eslintConfigPlugin.default]

export const recommendedQuickPickCss = [...eslintConfigPlugin.recommendedQuickPickCss]

export default defaultConfig
