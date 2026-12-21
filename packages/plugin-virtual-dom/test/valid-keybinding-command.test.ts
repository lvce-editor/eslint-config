import { RuleTester } from 'eslint'
import { fileURLToPath } from 'node:url'
import * as rule from '../src/rules/valid-keybinding-command.ts'

// cspell:ignore Exprssion

const getFilename = (fixture: string, path = 'src/parts/GetKeyBindings/GetKeyBindings.ts'): string => {
  return fileURLToPath(new URL(`../fixtures/command-map/${fixture}/${path}`, import.meta.url))
}

const filename = getFilename('view')

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
  },
})

ruleTester.run('valid-keybinding-command', rule, {
  invalid: [
    {
      code: `
export const getKeyBindings = () => {
  return [
    {
      command: 'Source Control.acceptInput',
      key: KeyModifier.CtrlCmd | KeyCode.Enter,
      when: WhenExpression.FocusSourceControlInput,
    },
    { command: 'Source Control.focusFirst', key: KeyCode.Home, when: WhenExpression.FocusSourceControlList },
  ]
}
`,
      errors: [
        {
          column: 16,
          data: { command: 'Source Control.focusFirst', method: 'focusFirst' },
          endColumn: 43,
          line: 9,
          messageId: 'unknownCommand',
        },
      ],
      filename,
    },
    {
      code: `export const keyBindings = [{ command: 'SourceControl.acceptWhenExprssion', key: KeyCode.Enter }]`,
      errors: [
        {
          data: { command: 'SourceControl.acceptWhenExprssion', method: 'acceptWhenExprssion', suggestion: 'SourceControl.acceptWhenExpression' },
          messageId: 'unknownCommandWithSuggestion',
          suggestions: [
            {
              data: { suggestion: 'SourceControl.acceptWhenExpression' },
              messageId: 'replaceCommand',
              output: `export const keyBindings = [{ command: 'SourceControl.acceptWhenExpression', key: KeyCode.Enter }]`,
            },
          ],
        },
      ],
      filename,
    },
    {
      code: `export const keyBindings = [{ command: "Source Control.focusNest", key: KeyCode.DownArrow }]`,
      errors: [
        {
          data: { command: 'Source Control.focusNest', method: 'focusNest', suggestion: 'Source Control.focusNext' },
          messageId: 'unknownCommandWithSuggestion',
          suggestions: [
            {
              data: { suggestion: 'Source Control.focusNext' },
              messageId: 'replaceCommand',
              output: `export const keyBindings = [{ command: "Source Control.focusNext", key: KeyCode.DownArrow }]`,
            },
          ],
        },
      ],
      filename,
    },
    {
      code: `export const keyBindings = [{ command: 'Extensions.openSuggest', key: KeyCode.Space }]`,
      errors: [
        {
          data: { command: 'Extensions.openSuggest', method: 'openSuggest' },
          messageId: 'unknownCommand',
        },
      ],
      filename,
    },
    {
      code: `export const keyBindings = [{ command: 'source control.selectAll', key: KeyCode.KeyA }]`,
      errors: [
        {
          data: { command: 'source control.selectAll', method: 'selectAll' },
          messageId: 'unknownCommand',
        },
      ],
      filename,
    },
    {
      code: `export const keyBindings = [{ command: 'SourceControl.focusLast', key: KeyCode.End }]`,
      errors: [
        {
          messageId: 'unknownCommand',
        },
      ],
      filename: getFilename('view', 'src/parts/GetKeyBindings/Nested/GetListKeyBindings.ts'),
    },
    {
      code: `export const keyBindings = [{ command: 'SourceControl.focusLast', key: KeyCode.End }]`,
      errors: [
        {
          messageId: 'unknownCommand',
        },
      ],
      filename: getFilename('view', 'src/keyBindings.js'),
    },
    {
      code: `export const keyBindings = [{ command: 'Dialog.focusPrevious', key: KeyCode.UpArrow }]`,
      errors: [
        {
          data: { command: 'Dialog.focusPrevious', method: 'focusPrevious' },
          messageId: 'unknownCommand',
        },
      ],
      filename: getFilename('spread-local'),
    },
  ],
  valid: [
    {
      code: `
export const getKeyBindings = () => {
  return [
    { command: 'Source Control.acceptInput', key: KeyModifier.CtrlCmd | KeyCode.Enter },
    { command: 'Source Control.focusNext', key: KeyCode.DownArrow },
    { command: 'SourceControl.focusPrevious', key: KeyCode.UpArrow },
  ]
}
`,
      filename,
    },
    {
      // the view id of a keybinding can differ from the command map prefix
      code: `export const keyBindings = [{ command: 'Extensions.closeSuggest', key: KeyCode.Escape }]`,
      filename,
    },
    {
      // commands of other workers are not checked
      code: `export const keyBindings = [{ command: 'Editor.executeWidgetCommand', key: KeyCode.Enter, args: ['Completions', 'selectCurrent'] }]`,
      filename,
    },
    {
      code: `export const keyBindings = [{ command: 'Main.focusFirst', key: KeyCode.Home }]`,
      filename,
    },
    {
      // the renderer worker adds these commands to a view
      code: `export const keyBindings = [{ command: 'Source Control.focus', key: KeyCode.KeyG }, { command: 'Source Control.hotReload', key: KeyCode.F5 }]`,
      filename,
    },
    {
      // not a keybinding: no key property
      code: `export const menuEntries = [{ command: 'SourceControl.focusFirst', id: 'focusFirst', label: focusFirst() }]`,
      filename,
    },
    {
      code: `export const keyBindings = [{ command: getCommand(), key: KeyCode.Home }, { command: commandId, key: KeyCode.End }]`,
      filename,
    },
    {
      code: `export const keyBindings = [{ command: 'focusFirst', key: KeyCode.Home }, { command: 'SourceControl.', key: KeyCode.End }]`,
      filename,
    },
    {
      // keys of a spread object literal of the same file are part of the command map
      code: `export const keyBindings = [{ command: 'Dialog.focusNext', key: KeyCode.DownArrow }, { command: 'Dialog.show', key: KeyCode.Enter }]`,
      filename: getFilename('spread-local'),
    },
    {
      code: `export const keyBindings = [{ command: 'Preview.focusFirst', key: KeyCode.Home }]`,
      filename: getFilename('spread-imported'),
    },
    {
      code: `export const keyBindings = [{ command: 'Output.focusFirst', key: KeyCode.Home }]`,
      filename: getFilename('computed-key'),
    },
    {
      code: `export const keyBindings = [{ command: 'Output.focusLast', key: KeyCode.End }]`,
      filename: getFilename('re-export'),
    },
    {
      // keys are added to the command map at runtime
      code: `export const keyBindings = [{ command: 'Editor.cursorLeft', key: KeyCode.LeftArrow }]`,
      filename: getFilename('mutated'),
    },
    {
      code: `export const keyBindings = [{ command: 'SourceControl.focusFirst', key: KeyCode.Home }]`,
      filename: getFilename('missing'),
    },
    {
      // the file is not on disk
      code: `export const keyBindings = [{ command: 'SourceControl.focusLast', key: KeyCode.End }]`,
      filename: 'src/parts/GetKeyBindings/GetKeyBindings.ts',
    },
    `export const keyBindings = [{ command: 'SourceControl.selectAll', key: KeyCode.KeyA }]`,
  ],
})
