import { RuleTester } from 'eslint'
import * as rule from '../src/rules/require-setup-before-open.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 2022,
    sourceType: 'module',
  },
})

const testFunction = (body: string): string => {
  return `export const test = async ({ Command, Editor, expect, Explorer, Extension, FileSystem, Locator, Main, Settings, Workspace }) => {
${body}
}`
}

ruleTester.run('require-setup-before-open', rule, {
  invalid: [
    {
      code: testFunction(`
  const tmpDir = await FileSystem.getTmpDir()
  await Workspace.setUri(tmpDir)
  await FileSystem.writeFile(\`\${tmpDir}/file.txt\`, 'content')
  await Main.openUri(\`\${tmpDir}/file.txt\`)
  await Editor.shouldHaveText('content')`),
      errors: [{ data: { open: 'Workspace.setUri' }, messageId: 'writeAfterOpen' }],
    },
    {
      code: testFunction(`
  const tmpDir = await FileSystem.getTmpDir()
  await Workspace.setPath(tmpDir)
  await FileSystem.mkdir(\`\${tmpDir}/folder\`)
  await FileSystem.setFiles([{ content: '', uri: \`\${tmpDir}/folder/file.txt\` }])
  await Command.execute('Git.init')
  await expect(Locator('.TreeItem')).toHaveCount(2)`),
      errors: [
        { data: { open: 'Workspace.setPath' }, messageId: 'writeAfterOpen' },
        { data: { open: 'Workspace.setPath' }, messageId: 'writeAfterOpen' },
      ],
    },
    {
      code: `export async function test({ FileSystem, Workspace, Git }) {
  await Workspace.setUri(tmpDir)
  if (withFile) {
    await FileSystem.writeJson(\`\${tmpDir}/package.json\`, {})
  }
  await Git.init()
  await Git.shouldHaveInvocations([])
}`,
      errors: [{ messageId: 'writeAfterOpen' }],
    },
    {
      code: testFunction(`
  await Workspace.setUri(tmpDir)
  await Extension.addWebExtension(import.meta.resolve('../fixtures/sample'))
  await Main.openUri(\`\${tmpDir}/test.xyz\`)
  await Editor.shouldHaveDiagnostics([])`),
      errors: [{ messageId: 'extensionAfterOpen' }],
    },
    {
      code: testFunction(`
  await Main.openUri(\`\${tmpDir}/test.xyz\`)
  await Extension.addNodeExtension(extensionPath)
  await Editor.openCompletion()
  await expect(Locator('#Completions')).toBeVisible()`),
      errors: [{ messageId: 'extensionAfterOpen' }],
    },
    {
      code: testFunction(`
  await Workspace.setUri(tmpDir)
  await Main.openUri(\`\${tmpDir}/file.txt\`)
  await Settings.update({ 'editor.lineNumbers': false })
  await Editor.type('a')
  await Editor.shouldHaveText('a')`),
      errors: [{ data: { open: 'Main.openUri' }, messageId: 'settingsAfterOpen' }],
    },
    {
      // A refresh before the write does not make up for it.
      code: testFunction(`
  await Explorer.refresh()
  await Workspace.setUri(tmpDir)
  await FileSystem.writeFile(\`\${tmpDir}/file.txt\`, '')
  await Main.openUri(\`\${tmpDir}/file.txt\`)
  await Editor.shouldHaveText('')`),
      errors: [{ messageId: 'writeAfterOpen' }],
    },
  ],
  valid: [
    testFunction(`
  const tmpDir = await FileSystem.getTmpDir()
  await FileSystem.writeFile(\`\${tmpDir}/file.txt\`, 'content')
  await Extension.addWebExtension(extensionUri)
  await Settings.update({ 'editor.lineNumbers': false })
  await Workspace.setUri(tmpDir)
  await Main.openUri(\`\${tmpDir}/file.txt\`)
  await Editor.shouldHaveText('content')`),
    // The write is the action under test: it is followed by an assertion.
    testFunction(`
  await Workspace.setUri(tmpDir)
  await FileSystem.writeFile(\`\${tmpDir}/created.txt\`, '')
  await expect(Locator('.TreeItem[aria-label="created.txt"]')).toBeVisible()`),
    testFunction(`
  await Workspace.setUri(tmpDir)
  await FileSystem.writeFile(\`\${tmpDir}/created.txt\`, '')
  await Explorer.refresh()
  await Explorer.shouldHaveItem('created.txt')`),
    testFunction(`
  await Workspace.setUri(tmpDir)
  await FileSystem.writeFile(\`\${tmpDir}/created.txt\`, '')
  await Explorer.handleFileWatcherEvent({ type: 'create', uri: \`\${tmpDir}/created.txt\` })
  await expect(Locator('.TreeItem')).toHaveCount(1)`),
    // Writes in a later phase of the test, after an action or assertion, are not reported.
    testFunction(`
  await Workspace.setUri(tmpDir)
  await Main.openUri(\`\${tmpDir}/first.txt\`)
  await Editor.shouldHaveText('first')
  await FileSystem.writeFile(\`\${tmpDir}/second.txt\`, 'second')
  await Main.openUri(\`\${tmpDir}/second.txt\`)
  await Editor.shouldHaveText('second')`),
    testFunction(`
  await Workspace.setUri(workspaceDir)
  await Git.stage('file.txt')
  await FileSystem.writeFile(\`\${workspaceDir}/file.txt\`, 'working content')
  await Command.execute('ExtensionHost.executeCommand', 'git.discard', 'file.txt')
  await FileSystem.shouldHaveFile(\`\${workspaceDir}/file.txt\`, 'staged content')`),
    // A setup write inside a loop that also opens files runs after the previous iteration's actions.
    testFunction(`
  await Workspace.setUri(tmpDir)
  for (const name of ['a.txt', 'b.txt']) {
    await FileSystem.writeFile(\`\${tmpDir}/\${name}\`, name)
    await Main.openUri(\`\${tmpDir}/\${name}\`)
    await Editor.shouldHaveText(name)
  }`),
    // Changing a setting of an open editor is the action under test when it is followed by an assertion.
    testFunction(`
  await Main.openUri(\`\${tmpDir}/file.txt\`)
  await Settings.update({ 'editor.lineNumbers': true })
  await expect(Locator('.Gutter')).toBeVisible()`),
    testFunction(`
  await Main.openUri(uri)
  await Settings.update({ 'editor.diagnostics': true })
  await Command.execute('Editor.waitForDiagnostics')
  await Editor.shouldHaveDiagnostics([])`),
    testFunction(`
  await Main.openUri(uri)
  await Settings.update({ 'editor.fontSize': 30 })
  const fontSize = await Command.execute('Preferences.get', 'editor.fontSize')
  if (fontSize !== 30) {
    throw new Error('unexpected font size')
  }`),
    // Settings after opening only the workspace are fine: no editor exists yet.
    testFunction(`
  await Workspace.setUri(tmpDir)
  await Settings.update({ 'editor.lineNumbers': false })
  await Main.openUri(\`\${tmpDir}/file.txt\`)
  await Editor.shouldHaveText('')`),
    // Writes before opening a file, without a workspace, are fine.
    testFunction(`
  await Main.openUri(\`\${tmpDir}/a.txt\`)
  await FileSystem.writeFile(\`\${tmpDir}/b.txt\`, '')
  await Main.openUri(\`\${tmpDir}/b.txt\`)
  await Editor.shouldHaveText('')`),
    // Nested functions are not followed.
    testFunction(`
  await Workspace.setUri(tmpDir)
  const createFile = async () => {
    await FileSystem.writeFile(\`\${tmpDir}/file.txt\`, '')
  }
  await Main.openUri(\`\${tmpDir}/other.txt\`)
  await Editor.shouldHaveText('')`),
    `export const setup = async ({ FileSystem, Workspace }) => {
  await Workspace.setUri(tmpDir)
  await FileSystem.writeFile(\`\${tmpDir}/file.txt\`, '')
}`,
  ],
})
