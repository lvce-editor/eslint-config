import { expect, test } from '@jest/globals'
import { runConfiguredFixture, runFixture } from './util.ts'

// cspell:ignore moby

const cases = [
  {
    expected: [
      {
        filePath: '.devcontainer/devcontainer.json:5',
        message: 'docker-in-docker devcontainer feature must use version 4',
      },
    ],
    name: 'plugin-devcontainer-docker-in-docker-version',
  },
  {
    expected: [
      {
        filePath: '.devcontainer/devcontainer.json:5',
        message: 'docker-in-docker devcontainer feature must configure "moby": false',
      },
    ],
    name: 'plugin-devcontainer-docker-in-docker-moby',
  },
  {
    expected: [],
    name: 'plugin-devcontainer-docker-in-docker-valid',
  },
  {
    expected: [
      {
        filePath: 'e2e/main.ts:3',
        message:
          'Use FileSystem.setFiles([...fileItems]) instead of multiple adjacent FileSystem.writeFile calls so files can be written in parallel.',
      },
    ],
    name: 'plugin-e2e-prefer-filesystem-set-files',
  },
  {
    expected: [
      {
        filePath: 'e2e/main.ts:2',
        message: 'Use toBeHidden() instead of not.toBeVisible().',
      },
    ],
    name: 'plugin-e2e-prefer-to-be-hidden',
  },
  {
    expected: [
      {
        filePath: 'e2e/main.ts:2',
        message:
          'Declare the result of `addWebExtension` with `await using`, so the extension is removed when the test ends, for example `await using _extension = await Extension.addWebExtension(...)`.',
      },
    ],
    name: 'plugin-e2e-require-await-using-extension',
  },
  {
    expected: [
      {
        filePath: 'tsconfig.json:3',
        message: 'assumeChangesOnlyAffectDirectDependencies rule should be enabled',
      },
    ],
    name: 'plugin-tsconfig-assume-direct-dependencies',
  },
  {
    expected: [
      {
        filePath: 'tsconfig.json:5',
        message: 'exactOptionalPropertyTypes rule should be enabled',
      },
    ],
    name: 'plugin-tsconfig-exact-optional-property-types',
  },
  {
    expected: [
      {
        filePath: 'tsconfig.json:6',
        message: 'forceConsistentCasingInFileNames rule should be enabled',
      },
    ],
    name: 'plugin-tsconfig-force-consistent-casing',
  },
  {
    expected: [
      {
        filePath: 'tsconfig.json:11',
        message: 'strict mode should be enabled',
      },
    ],
    name: 'plugin-tsconfig-strict',
  },
  {
    expected: [
      {
        filePath: 'extension.json:1',
        message: 'extensions with a main entry must configure contentSecurityPolicy',
      },
    ],
    name: 'plugin-extension-json-content-security-policy',
  },
  {
    expected: [
      {
        filePath: 'extension.json:9',
        message: 'extension keybinding key is invalid',
      },
    ],
    name: 'plugin-extension-json-valid-keybindings',
  },
  {
    expected: [
      {
        filePath: 'extension.json:14',
        message: 'extension keybinding command "sample.stop" must be declared in commands',
      },
    ],
    name: 'plugin-extension-json-keybinding-command-declared',
  },
  {
    expected: [
      {
        filePath: 'extension.json:2',
        message: 'extension languages array must not be empty',
      },
    ],
    name: 'plugin-extension-json-non-empty-languages',
  },
  {
    expected: [
      {
        filePath: 'extension.json:2',
        message: 'extension activation events must be sorted',
      },
    ],
    name: 'plugin-extension-json-sorted-activation-events',
  },
  {
    expected: [
      {
        filePath: '.devcontainer/devcontainer.json:2',
        message: 'Unsupported devcontainer image: node:24',
      },
    ],
    name: 'plugin-devcontainer-allowed-image',
  },
  {
    expected: [
      {
        filePath: '.devcontainer/devcontainer.json:3',
        message: 'desktop-lite devcontainer feature must be enabled',
      },
    ],
    name: 'plugin-devcontainer-desktop-lite-feature',
  },
  {
    expected: [
      {
        filePath: '.github/workflows/ci.yml:4',
        message: 'Unsupported fail fast value: test',
      },
    ],
    name: 'plugin-github-actions-fail-fast',
  },
  {
    expected: [
      {
        filePath: '.github/workflows/ci.yml:7',
        message: 'Unsupported github token value: 123',
      },
    ],
    name: 'plugin-github-actions-github-token',
  },
  {
    expected: [
      {
        filePath: '.github/workflows/ci.yml:4',
        message: 'Unsupported max parallel value: test',
      },
    ],
    name: 'plugin-github-actions-max-parallel',
  },
  {
    expected: [
      {
        filePath: '.github/workflows/ci.yml:7',
        message: 'Unsupported npm registry value: https://example.com',
      },
    ],
    name: 'plugin-github-actions-npm-registry',
  },
  {
    expected: [
      {
        filePath: '.github/workflows/ci.yml:7',
        message: 'Unsupported node version file value: abc',
      },
    ],
    name: 'plugin-github-actions-node-version-file',
  },
  {
    expected: [
      {
        filePath: '.github/workflows/ci.yml:4',
        message: 'Unsupported timeout minutes value: test',
      },
    ],
    name: 'plugin-github-actions-timeout-minutes',
  },
  {
    expected: [
      {
        filePath: 'src/main.ts:1',
        message: 'Add an accessible name to this virtual-dom `Button` control.',
      },
    ],
    name: 'plugin-virtual-dom-accessible-control-name',
  },
  {
    expected: [
      {
        filePath: 'src/main.ts:3',
        message: 'Add an explicit `role` to clickable virtual-dom div nodes.',
      },
    ],
    name: 'plugin-virtual-dom-clickable-div-role',
  },
  {
    expected: [
      {
        filePath: '.github/workflows/ci.yml:1',
        message: '.github/workflows/actions.lock is missing. Run `gh actions-lock --no-narrow` to create it.',
      },
    ],
    name: 'plugin-github-actions-actions-lock-missing',
  },
  {
    expected: [
      {
        filePath: '.github/workflows/ci.yml:1',
        message:
          '.github/workflows/actions.lock locks actions/checkout@v6, which this workflow does not use. Run `gh actions-lock --no-narrow` to update it.',
      },
      {
        filePath: '.github/workflows/ci.yml:8',
        message: 'actions/checkout@v7 is not locked in .github/workflows/actions.lock. Run `gh actions-lock --no-narrow` to update it.',
      },
    ],
    name: 'plugin-github-actions-actions-lock-outdated',
  },
  {
    expected: [
      {
        filePath: '.github/workflows/ci.yml:8',
        message:
          'Include ${{ runner.arch }} in the node_modules cache key. runner.os is the same on x64 and arm runners, so native modules would be restored on the wrong architecture.',
      },
    ],
    name: 'plugin-github-actions-cache-key-includes-arch',
  },
  {
    expected: [
      {
        filePath: '.github/workflows/ci.yml:5',
        message: 'Set if-no-files-found: error on actions/upload-artifact. The default only warns, so a wrong path silently uploads nothing.',
      },
    ],
    name: 'plugin-github-actions-upload-artifact-if-no-files-found',
  },
  {
    expected: [
      {
        filePath: '.github/workflows/release.yml:5',
        message:
          'actions/upload-release-asset is archived and no longer maintained. Use softprops/action-gh-release with files, or gh release upload instead.',
      },
    ],
    name: 'plugin-github-actions-no-deprecated-actions',
  },
  {
    expected: [
      {
        filePath: 'tsconfig.json:9',
        message: 'noFallthroughCasesInSwitch should be enabled',
      },
    ],
    name: 'plugin-tsconfig-no-fallthrough-cases-in-switch',
  },
  {
    expected: [
      {
        filePath: 'tsconfig.json:7',
        message: 'libReplacement should be set to false, so TypeScript does not look up @typescript/lib-* packages',
      },
    ],
    name: 'plugin-tsconfig-lib-replacement',
  },
  {
    expected: [
      {
        filePath: 'tsconfig.json:7',
        message: 'Use lowercase "webworker" instead of "WebWorker" for lib',
      },
      {
        filePath: 'tsconfig.json:9',
        message: 'Use lowercase "nodenext" instead of "NodeNext" for module',
      },
    ],
    name: 'plugin-tsconfig-consistent-option-casing',
  },
  {
    expected: [
      {
        filePath: '.nvmrc:1',
        message: '.nvmrc should contain only "26.15.1", without a v prefix or extra whitespace',
      },
    ],
    name: 'plugin-nvmrc-format',
  },
  {
    expected: [
      {
        filePath: 'package.json:6',
        message: '.nvmrc version 26.15.1 does not satisfy engines.node "^24.0.0"',
      },
    ],
    name: 'plugin-nvmrc-engines-match-nvmrc',
  },
  {
    expected: [
      {
        filePath: 'src/main.ts:2',
        message: 'Move the user-facing text "Close Settings" into a strings module (for example UiStrings) so it can be translated.',
      },
    ],
    name: 'plugin-virtual-dom-no-hardcoded-ui-strings',
  },
  {
    expected: [
      {
        filePath: 'src/main.ts:2',
        message:
          'Do not call Date.now() while rendering. Read the value in a state update and render from state, so the same state always produces the same nodes.',
      },
    ],
    name: 'plugin-virtual-dom-no-nondeterministic-render',
  },
  {
    expected: [
      {
        filePath: 'src/main.ts:1',
        message: 'Create virtual DOM nodes directly as plain objects and arrays instead of using `node(...)` and flattening a nested tree.',
      },
    ],
    name: 'plugin-virtual-dom-no-element-helper-node',
  },
] as const

test.each(cases)('$name', async ({ expected, name }) => {
  expect(await runConfiguredFixture(name)).toStrictEqual(expected)
})

test('plugin-github-actions-needs-reference', async () => {
  const { expected, parsed } = await runFixture('invalid-needs-reference')
  expect(parsed).toStrictEqual(expected)
})

test('plugin-github-actions-working-directory', async () => {
  const { expected, parsed } = await runFixture('invalid-working-directory')
  expect(parsed).toStrictEqual(expected)
})
