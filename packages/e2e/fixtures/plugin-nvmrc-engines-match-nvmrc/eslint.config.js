import { defineConfig } from 'eslint/config'
import nvmrcConfig from '../../../plugin-nvmrc/src/index.ts'

export default defineConfig(
  nvmrcConfig.map((config) => ({
    ...config,
    rules: {
      ...config.rules,
      'nvmrc/valid-version': ['error', { badVersions: [], maximumVersion: '27.0.0', minimumVersion: '20.0.0' }],
    },
  })),
)
