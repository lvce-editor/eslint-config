import json from '@eslint/json'
import { RuleTester } from 'eslint'
import * as rule from '../src/rules/keybinding-command-declared.ts'

const ruleTester = new RuleTester({
  language: 'json/json',
  plugins: {
    json,
  },
})

ruleTester.run('keybinding-command-declared', rule, {
  invalid: [
    {
      // lvce-editor/codex#99: Shift+Tab did nothing because the command was not declared.
      code: `{
  "commands": [{ "id": "claude.open", "label": "Claude Code: Open" }],
  "keybindings": [{ "key": "shift+Tab", "command": "claude.permissionMode.cycle", "when": "focus.claudeInput" }]
}`,
      errors: [{ column: 52, data: { command: 'claude.permissionMode.cycle' }, line: 3, messageId: 'undeclaredCommand' }],
    },
    {
      // lvce-editor/codex#99: the keys of the menus were bound to undeclared commands as well.
      code: `{
  "commands": [
    { "id": "claude.slashMenu.selectNext", "label": "Claude Code: Select Next Slash Command" }
  ],
  "keybindings": [
    { "key": "ArrowDown", "command": "claude.slashMenu.selectNext", "when": "focus.claudeSlashMenu" },
    { "key": "ArrowDown", "command": "claude.addMenu.selectNext", "when": "focus.claudeAddMenu" },
    { "key": "Enter", "command": "claude.addMenu.accept", "when": "focus.claudeAddMenu" },
    { "key": "Escape", "command": "claude.addMenu.close", "when": "focus.claudeAddMenu" }
  ]
}`,
      errors: [
        { data: { command: 'claude.addMenu.selectNext' }, line: 7, messageId: 'undeclaredCommand' },
        { data: { command: 'claude.addMenu.accept' }, line: 8, messageId: 'undeclaredCommand' },
        { data: { command: 'claude.addMenu.close' }, line: 9, messageId: 'undeclaredCommand' },
      ],
    },
    {
      code: '{"keybindings": [{"key": "Ctrl+N", "command": "sample.run"}]}',
      errors: [{ messageId: 'undeclaredCommand' }],
    },
    {
      code: '{"commands": [], "keybindings": [{"key": "Ctrl+N", "command": "sample.run"}]}',
      errors: [{ messageId: 'undeclaredCommand' }],
    },
    {
      code: '{"commands": {}, "keybindings": [{"key": "Ctrl+N", "command": "sample.run"}]}',
      errors: [{ messageId: 'undeclaredCommand' }],
    },
    {
      code: '{"commands": [null, {}, {"id": 1}, {"label": "sample.run"}], "keybindings": [{"key": "Ctrl+N", "command": "sample.run"}]}',
      errors: [{ messageId: 'undeclaredCommand' }],
    },
    {
      code: '{"commands": [{"id": "sample.Run"}], "keybindings": [{"key": "Ctrl+N", "command": "sample.run"}]}',
      errors: [{ messageId: 'undeclaredCommand' }],
    },
    {
      code: '{"commands": [{"id": "sample.run"}], "keybindings": [{"key": "Ctrl+N", "command": "sample.run"}, {"key": "Ctrl+M", "command": "sample.stop"}]}',
      errors: [{ data: { command: 'sample.stop' }, messageId: 'undeclaredCommand' }],
    },
    {
      code: '{"keybindings": [{"key": "Ctrl+S", "command": "Editor.save"}, {"key": "Ctrl+N", "command": "sample.run"}]}',
      errors: [{ data: { command: 'sample.run' }, messageId: 'undeclaredCommand' }],
      options: [{ allow: ['Editor.save'] }],
    },
  ],
  valid: [
    '{}',
    '[]',
    '{"commands": [{"id": "sample.run"}]}',
    '{"keybindings": []}',
    {
      // lvce-editor/codex#99 after the fix
      code: `{
  "commands": [
    { "id": "claude.open", "label": "Claude Code: Open" },
    { "id": "claude.addMenu.accept", "label": "Claude Code: Choose Highlighted Attachment Action" },
    { "id": "claude.permissionMode.cycle", "label": "Claude Code: Switch Mode" }
  ],
  "keybindings": [
    { "key": "Enter", "command": "claude.addMenu.accept", "when": "focus.claudeAddMenu" },
    { "key": "shift+Tab", "command": "claude.permissionMode.cycle", "when": "focus.claudeInput" }
  ]
}`,
    },
    '{"commands": [{"id": "sample.run"}], "keybindings": [{"key": "Ctrl+N", "command": "sample.run"}, {"key": "Ctrl+M", "command": "sample.run", "args": [1]}]}',
    '{"keybindings": [{"key": "Ctrl+N", "command": "sample.run"}], "commands": [{"id": "sample.run"}]}',
    // malformed keybindings are reported by valid-keybindings
    '{"keybindings": {}}',
    '{"keybindings": [null, {}, {"key": "Ctrl+N"}, {"key": "Ctrl+N", "command": 1}]}',
    {
      code: '{"keybindings": [{"key": "Ctrl+S", "command": "Editor.save"}]}',
      options: [{ allow: ['Editor.save'] }],
    },
  ],
})
