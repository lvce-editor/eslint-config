import type { Linter } from 'eslint'
import * as parserYAML from 'yaml-eslint-parser'
import * as actionVersions from './rules/action-versions.ts'
import * as actionsLock from './rules/actions-lock.ts'
import * as cacheKeyIncludesArch from './rules/cache-key-includes-arch.ts'
import * as ciVersions from './rules/ci-versions.ts'
import * as failFast from './rules/fail-fast.ts'
import * as githubPages from './rules/github-pages.ts'
import * as githubToken from './rules/github-token.ts'
import * as matrix from './rules/matrix.ts'
import * as maxParallel from './rules/max-parallel.ts'
import * as needs from './rules/needs.ts'
import * as noDeprecatedActions from './rules/no-deprecated-actions.ts'
import * as noE2eInRelease from './rules/no-e2e-in-release.ts'
import * as noMeasureInRelease from './rules/no-measure-in-release.ts'
import * as noNpmToken from './rules/no-npm-token.ts'
import * as noWorkflowWritePermissions from './rules/no-workflow-write-permissions.ts'
import * as nodeVersionFile from './rules/node-version-file.ts'
import * as npmRegistry from './rules/npm-registry.ts'
import * as npmTaskOrder from './rules/npm-task-order.ts'
import * as npm from './rules/npm.ts'
import * as on from './rules/on.ts'
import * as permissions from './rules/permissions.ts'
import * as pythonVersion from './rules/python-version.ts'
import * as releaseAction from './rules/release-action.ts'
import * as requirePermissions from './rules/require-permissions.ts'
import * as shell from './rules/shell.ts'
import * as timeoutMinutes from './rules/timeout-minutes.ts'
import * as uploadArtifactIfNoFilesFound from './rules/upload-artifact-if-no-files-found.ts'
import * as workingDirectory from './rules/working-directory.ts'

const plugin = {
  meta: {
    name: 'github-actions',
    version: '0.0.1',
  },
  rules: {
    'action-versions': actionVersions,
    'actions-lock': actionsLock,
    'cache-key-includes-arch': cacheKeyIncludesArch,
    'ci-versions': ciVersions,
    'fail-fast': failFast,
    'github-pages': githubPages,
    'github-token': githubToken,
    matrix: matrix,
    'max-parallel': maxParallel,
    needs: needs,
    'no-deprecated-actions': noDeprecatedActions,
    'no-e2e-in-release': noE2eInRelease,
    'no-measure-in-release': noMeasureInRelease,
    'no-npm-token': noNpmToken,
    'no-workflow-write-permissions': noWorkflowWritePermissions,
    'node-version-file': nodeVersionFile,
    npm: npm,
    'npm-registry': npmRegistry,
    'npm-task-order': npmTaskOrder,
    on: on,
    permissions,
    'python-version': pythonVersion,
    'release-action': releaseAction,
    'require-permissions': requirePermissions,
    shell,
    'timeout-minutes': timeoutMinutes,
    'upload-artifact-if-no-files-found': uploadArtifactIfNoFilesFound,
    'working-directory': workingDirectory,
  },
}

const recommended: Linter.Config[] = [
  {
    files: ['**/.github/workflows/*.y?(a)ml'],
    languageOptions: {
      parser: parserYAML,
    },
    plugins: {
      'github-actions': plugin,
    },
    rules: {
      'github-actions/action-versions': 'error',
      'github-actions/actions-lock': 'error',
      'github-actions/cache-key-includes-arch': 'error',
      'github-actions/ci-versions': 'error',
      'github-actions/fail-fast': 'error',
      'github-actions/github-pages': 'error',
      'github-actions/github-token': 'error',
      'github-actions/matrix': 'off',
      'github-actions/max-parallel': 'error',
      'github-actions/needs': 'error',
      'github-actions/no-deprecated-actions': 'error',
      'github-actions/no-e2e-in-release': 'error',
      'github-actions/no-measure-in-release': 'error',
      'github-actions/no-npm-token': 'error',
      'github-actions/no-workflow-write-permissions': 'error',
      'github-actions/node-version-file': 'error',
      'github-actions/npm': 'error',
      'github-actions/npm-registry': 'error',
      'github-actions/npm-task-order': 'error',
      'github-actions/on': 'error',
      'github-actions/permissions': 'off',
      'github-actions/python-version': 'error',
      'github-actions/release-action': 'error',
      'github-actions/require-permissions': 'error',
      'github-actions/shell': 'error',
      'github-actions/timeout-minutes': 'error',
      'github-actions/upload-artifact-if-no-files-found': 'error',
      'github-actions/working-directory': 'error',
    },
  },
]

export default recommended
