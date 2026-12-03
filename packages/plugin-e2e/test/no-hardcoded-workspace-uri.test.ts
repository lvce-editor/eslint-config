import { RuleTester } from 'eslint'
import * as rule from '../src/rules/no-hardcoded-workspace-uri.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 2022,
    sourceType: 'module',
  },
})

ruleTester.run('no-hardcoded-workspace-uri', rule, {
  invalid: [
    {
      code: `
export const test = async ({ ClipBoard, FileSystem, Workspace }) => {
  const tmpDir = await FileSystem.getTmpDir()
  await Workspace.setUri(tmpDir)
  await ClipBoard.shouldHaveText('memfs:///workspace/a/b.txt')
}
`,
      errors: [{ messageId: 'noHardcodedWorkspaceUri' }],
    },
    {
      code: `
export const test = async ({ ClipBoard, FileSystem }) => {
  await ClipBoard.shouldHaveText(\`memfs:///workspace/\${name}\`)
  const tmpDir = await FileSystem.getTmpDir()
}
`,
      errors: [{ messageId: 'noHardcodedWorkspaceUri' }],
    },
    {
      code: `
export const test = async (api) => {
  const tmpDir = await api.FileSystem.getTmpDir({ scheme: 'memfs' })
  await api.Main.openUri("memfs:///workspace/a.txt")
  await api.Main.openUri('memfs:///workspace/b.txt')
}
`,
      errors: [{ messageId: 'noHardcodedWorkspaceUri' }, { messageId: 'noHardcodedWorkspaceUri' }],
    },
  ],
  valid: [
    {
      code: `
export const test = async ({ ClipBoard, FileSystem }) => {
  const tmpDir = await FileSystem.getTmpDir()
  await ClipBoard.shouldHaveText(\`\${tmpDir}/a/b.txt\`)
}
`,
    },
    {
      code: `
export const test = async ({ FileSystem, Main }) => {
  await FileSystem.writeFile('memfs:///workspace/a.txt', '')
  await Main.openUri('memfs:///workspace/a.txt')
}
`,
    },
    {
      code: `
export const test = async ({ FileSystem }) => {
  const tmpDir = await FileSystem.getTmpDir({ scheme: 'memfs' })
  await FileSystem.writeFile(\`\${tmpDir}/a.txt\`, 'memfs')
}
`,
    },
  ],
})
